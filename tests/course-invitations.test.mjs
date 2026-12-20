import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import ts from "typescript";
import { createCourseInvitationToken, hashCourseInvitationToken } from "../src/lib/course-invitation-token.mjs";

const fixture = await readFile(new URL("./fixtures/course-invitations.sql", import.meta.url), "utf8");
const migration = await readFile(new URL("../supabase/migrations/20261220000000_course_invitations.sql", import.meta.url), "utf8");
const id = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const hash = (n) => createHash("sha256").update(String(n)).digest("hex");
const hashes = Array.from({ length: 16 }, (_, n) => hash(n));

test("invitation tokens are 256-bit, unique, and hashed before persistence", () => {
  const tokens = Array.from({ length: 16 }, createCourseInvitationToken);
  assert.equal(new Set(tokens).size, 16);
  for (const token of tokens) {
    assert.match(token, /^[a-f0-9]{64}$/);
    assert.equal(hashCourseInvitationToken(token), createHash("sha256").update(token).digest("hex"));
    assert.notEqual(hashCourseInvitationToken(token), token);
  }
  for (const value of [null, 42, "", "a".repeat(63), "g".repeat(64), "a".repeat(65)]) {
    assert.equal(hashCourseInvitationToken(value), null);
  }
});

test("CLI writes and prints exactly 16 HTTPS links and revokes from the private file", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "mymentor-invitation-test-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL("../scripts/course-invitations.mjs", import.meta.url));
  const rpcStub = `
    import assert from 'node:assert/strict';
    import { writeFileSync } from 'node:fs';
    globalThis.fetch = async (input, init) => {
      const url = new URL(input);
      assert.equal(url.origin, 'https://supabase.example.test');
      const rpc = url.pathname.split('/').at(-1);
      const body = JSON.parse(init.body);
      if (rpc === 'course_invitation_target') return Response.json('${id(10)}');
      if (rpc === 'create_course_invitations') {
        assert.equal(body.p_token_hashes.length, 16);
        assert.ok(new Date(body.p_expires_at) > new Date());
        writeFileSync('created-hashes.json', JSON.stringify(body.p_token_hashes));
        return Response.json(16);
      }
      assert.equal(rpc, 'revoke_course_invitations');
      writeFileSync('revoked-hashes.json', JSON.stringify(body.p_token_hashes));
      return Response.json(body.p_token_hashes.length);
    };
  `;
  const run = (...args) => promisify(execFile)(process.execPath, ["--import", `data:text/javascript,${encodeURIComponent(rpcStub)}`, cli, ...args], {
    cwd,
    env: {
      ...process.env,
      NEXT_PUBLIC_SITE_URL: "https://mymentor.example.test",
      NEXT_PUBLIC_SUPABASE_URL: "https://supabase.example.test",
      SUPABASE_SERVICE_ROLE_KEY: "test-key",
    },
  });
  await assert.rejects(run("generate", "--course", "Other course", "--count", "16"), /Uprooting Drug Abuse/);
  await assert.rejects(run("generate", "--course", "Uprooting Drug Abuse", "--count", "15"), /count 16/);
  const { stdout, stderr } = await run("generate", "--course", "Uprooting Drug Abuse", "--count", "16");
  const links = stdout.trim().split("\n");
  assert.equal(links.length, 16);
  assert.equal(new Set(links).size, 16);
  const tokenHashes = links.map((line) => {
    assert.match(line, /^https:\/\/mymentor\.example\.test\/register\/invitation#[a-f0-9]{64}$/);
    assert.ok(!stderr.includes(line));
    return hashCourseInvitationToken(new URL(line).hash.slice(1));
  });
  assert.deepEqual(JSON.parse(await readFile(join(cwd, "created-hashes.json"), "utf8")), tokenHashes);
  const dir = join(cwd, "private-documents", "invitations");
  const [file] = await readdir(dir);
  const output = join(dir, file);
  assert.deepEqual((await readFile(output, "utf8")).trim().split("\r\n"), links);
  assert.match((await run("revoke", "--file", output, "--line", "2")).stdout, /Revoked 1 unused/);
  assert.deepEqual(JSON.parse(await readFile(join(cwd, "revoked-hashes.json"), "utf8")), [tokenHashes[1]]);
});

test("registration endpoint verifies the Auth receipt and releases failed reservations", async () => {
  const route = await readFile(new URL("../src/app/api/auth/course-invitation/route.ts", import.meta.url), "utf8");
  const code = ts.transpileModule(route, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const token = createCourseInvitationToken();
  const calls = [];
  let signedIn = false;
  let reservation = "ready";
  let signupMode = "failed";
  const admin = {
    async rpc(name, args) {
      calls.push(name);
      if (name === "course_invitation_is_open") return { data: args.p_token_hash === hashCourseInvitationToken(token) };
      if (name === "prepare_course_invitation") return { data: reservation };
      return { data: null };
    },
    from() {
      return { select() { return this; }, eq() { return this; }, async maybeSingle() {
        return { data: signupMode === "valid" ? { redeemed_by: id(1) } : null };
      } };
    },
  };
  const supabase = { auth: {
    async getUser() { return { data: { user: signedIn ? { id: id(2) } : null } }; },
    async signUp({ email, options }) {
      calls.push("signUp");
      assert.equal(email, "recipient@example.test");
      assert.deepEqual(Object.keys(options.data), ["course_invitation_registration"]);
      assert.equal(options.data.course_invitation_registration, id(100));
      return signupMode === "failed" ? { error: { code: "weak_password" } } : { data: { user: { id: id(1) }, session: null } };
    },
  } };
  const modules = {
    "node:crypto": { randomUUID: () => id(100) },
    "next/server": { NextResponse: Response },
    "@/lib/course-invitation-token.mjs": { hashCourseInvitationToken },
    "@/lib/security": { hasTrustedOrigin: (request) => new URL(request.url).origin === request.headers.get("origin"), requestClientKey: () => "test", takeRateLimit: async () => true },
    "@/lib/supabase/admin": { createSupabaseAdminClient: () => admin },
    "@/lib/supabase/server": { createSupabaseServerClient: () => supabase },
  };
  const exports = {};
  runInNewContext(code, { exports, Buffer, require: (name) => modules[name] });
  const origin = "https://mymentor.example.test";
  const post = (body, requestOrigin = origin) => exports.POST(new Request(`${origin}/api/auth/course-invitation`, {
    method: "POST", headers: { origin: requestOrigin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const registration = { action: "register", token, email: " Recipient@Example.Test ", password: "test-password-only", privacyAccepted: true, courseId: id(11) };

  assert.equal((await post(registration, "https://elsewhere.example.test")).status, 403);
  assert.equal((await post({ ...registration, privacyAccepted: false })).status, 400);
  assert.deepEqual(calls.splice(0), []);
  const checked = await post({ action: "validate", token });
  assert.equal(checked.headers.get("cache-control"), "no-store");
  assert.deepEqual(await checked.json(), { valid: true, signedIn: false });
  signedIn = true;
  assert.deepEqual(await (await post({ action: "validate", token })).json(), { valid: true, signedIn: true });
  const blocked = await post(registration);
  assert.equal(blocked.status, 409);
  assert.match((await blocked.json()).error, /signed in/);
  assert.deepEqual(calls.splice(0), ["course_invitation_is_open", "course_invitation_is_open"]);
  signedIn = false;

  assert.equal((await post(registration)).status, 400);
  assert.deepEqual(calls.splice(0), ["prepare_course_invitation", "signUp", "release_course_invitation"]);
  reservation = "existing_account";
  assert.equal((await post(registration)).status, 409);
  assert.deepEqual(calls.splice(0), ["prepare_course_invitation"]);
  reservation = "ready";
  signupMode = "obfuscated";
  assert.equal((await post(registration)).status, 409);
  assert.deepEqual(calls.splice(0), ["prepare_course_invitation", "signUp", "release_course_invitation"]);
  signupMode = "valid";
  assert.deepEqual(await (await post(registration)).json(), { needsEmailConfirmation: true });
});

test("migration enforces invitation issuance, atomic signup, revocation and course access", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(fixture);
  await db.exec(migration);

  const scalar = async (sql, params) => (await db.query(sql, params)).rows[0].value;
  const create = (values) => scalar("select public.create_course_invitations($1::text[], now() + interval '30 days') as value", [values]);
  const open = (tokenHash) => scalar("select public.course_invitation_is_open($1) as value", [tokenHash]);
  const prepare = (tokenHash, email, registrationId) => scalar(
    "select public.prepare_course_invitation($1, $2, $3) as value", [tokenHash, email, registrationId]);
  const signup = (userId, email, registrationId) => db.query(
    "insert into auth.users values ($1, $2, $3::jsonb)",
    [userId, email, JSON.stringify(registrationId ? { course_invitation_registration: registrationId, selected_course_id: id(11) } : {})]);

  await t.test("issue exactly 16 hashes as one batch for the published course", async () => {
    await db.exec("set role service_role");
    assert.equal(await scalar("select public.course_invitation_target() as value"), id(10));
    await assert.rejects(create(hashes.slice(0, 15)), /requires 16/);
    await assert.rejects(create([...hashes.slice(0, 15), hashes[0]]), /duplicate key/);
    assert.equal(await scalar("select count(*)::int as value from public.course_invitations"), 0);
    assert.equal(await create(hashes), 16);
    assert.equal(await scalar("select count(*)::int as value from public.course_invitations where course_id = $1", [id(10)]), 16);
    await db.exec("reset role");
  });

  await t.test("clients cannot read invitations, prepare claims, or create entitlements", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await assert.rejects(db.exec("select * from public.course_invitations"), /permission denied/);
      await assert.rejects(prepare(hashes[0], "user@example.test", id(100)), /permission denied/);
      await assert.rejects(db.exec("insert into public.course_entitlements default values"), /permission denied/);
      await db.exec("reset role");
    }
    await assert.rejects(signup(id(1), "forgery@example.test", id(999)), /Invitation is unavailable/);
    assert.equal(await scalar("select count(*)::int as value from auth.users"), 0);
  });

  await t.test("valid signup unlocks both full versions without payment, then rejects reuse", async () => {
    assert.equal(await open(hashes[0]), true);
    assert.equal(await prepare(hashes[0], "recipient@example.test", id(100)), "ready");
    await assert.rejects(signup(id(1), "wrong@example.test", id(100)), /Invitation is unavailable/);
    await signup(id(1), "recipient@example.test", id(100));
    assert.equal(await open(hashes[0]), false);
    assert.equal(await prepare(hashes[0], "other@example.test", id(101)), "unavailable");
    await assert.rejects(signup(id(2), "other@example.test", id(100)), /Invitation is unavailable/);
    const { rows } = await db.query("select course_version_id, access_level, active, chapter_id, payment_request_id from public.course_entitlements order by course_version_id");
    assert.deepEqual(rows, [20, 21].map((version) => ({ course_version_id: id(version), access_level: "full_course", active: true, chapter_id: null, payment_request_id: null })));
    assert.equal(await scalar("select count(*)::int as value from public.user_course_enrollments where user_id = $1", [id(1)]), 2);
    assert.equal(await scalar("select count(*)::int as value from public.payment_requests"), 0);
    const profile = (await db.query("select selected_course_id, display_name, username, onboarding_completed from public.profiles where user_id = $1", [id(1)])).rows[0];
    assert.deepEqual(profile, { selected_course_id: id(10), display_name: null, username: null, onboarding_completed: false });
  });

  await t.test("invalid, expired, wrong course, and revoked invitations are rejected", async () => {
    await db.query("update public.course_invitations set created_at = now() - interval '2 days', expires_at = now() - interval '1 day' where token_hash = $1", [hashes[1]]);
    await db.query("update public.course_invitations set course_id = $2 where token_hash = $1", [hashes[2], id(11)]);
    assert.equal(await prepare(hashes[3], "revoked@example.test", id(103)), "ready");
    assert.equal(await scalar("select public.revoke_course_invitations($1::text[]) as value", [[hashes[0], hashes[3]]]), 1);
    for (const tokenHash of [hash(999), ...hashes.slice(1, 4)]) {
      assert.equal(await open(tokenHash), false);
      assert.equal(await prepare(tokenHash, "rejected@example.test", id(104)), "unavailable");
    }
    await assert.rejects(signup(id(3), "revoked@example.test", id(103)), /Invitation is unavailable/);
  });

  await t.test("existing accounts and normal signup cannot redeem or consume an invitation", async () => {
    await signup(id(4), "regular@example.test");
    assert.equal(await prepare(hashes[4], "REGULAR@example.test", id(105)), "existing_account");
    assert.equal(await open(hashes[4]), true);
    await db.query("update auth.users set raw_user_meta_data = $2::jsonb where id = $1", [id(4), JSON.stringify({ course_invitation_registration: id(105) })]);
    assert.equal(await scalar("select count(*)::int as value from public.course_entitlements where user_id = $1", [id(4)]), 0);
  });

  await t.test("failed signup rolls back the account and entitlements, and the link can be retried", async () => {
    assert.equal(await prepare(hashes[5], "retry@example.test", id(106)), "ready");
    await assert.rejects(db.transaction(async (tx) => {
      await tx.query("insert into auth.users values ($1, $2, $3::jsonb)", [id(5), "retry@example.test", JSON.stringify({ course_invitation_registration: id(106) })]);
      throw new Error("Abort signup transaction");
    }), /Abort signup transaction/);
    assert.equal(await scalar("select count(*)::int as value from auth.users where id = $1", [id(5)]), 0);
    assert.equal(await scalar("select count(*)::int as value from public.course_entitlements where user_id = $1", [id(5)]), 0);
    await db.query("select public.release_course_invitation($1)", [id(106)]);
    assert.equal(await prepare(hashes[5], "retry@example.test", id(107)), "ready");
    await signup(id(5), "retry@example.test", id(107));
  });

  await t.test("competing registration attempts yield one winner", async () => {
    const attempts = await Promise.all([
      prepare(hashes[6], "race-one@example.test", id(108)),
      prepare(hashes[6], "race-two@example.test", id(109)),
    ]);
    assert.deepEqual([...attempts].sort(), ["ready", "unavailable"]);
    const winner = attempts.indexOf("ready");
    await signup(id(6), ["race-one@example.test", "race-two@example.test"][winner], id(108 + winner));
    assert.equal(await scalar("select count(*)::int as value from public.course_invitations where token_hash = $1 and redeemed_at is not null", [hashes[6]]), 1);
  });

  await t.test("deleting the recipient does not allow the link to be reused", async () => {
    await db.query("delete from auth.users where id = $1", [id(1)]);
    assert.equal(await open(hashes[0]), false);
    assert.equal(await scalar("select redeemed_by is null and redeemed_at is not null as value from public.course_invitations where token_hash = $1", [hashes[0]]), true);
  });
});
