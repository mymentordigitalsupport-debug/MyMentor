import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(new URL(url).hostname, "xlwopbfirypejwkknhhd.supabase.co", "Use only the approved test project");

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const id = randomUUID();
const email = `http-delete-qa-${id}@example.com`;
const password = randomBytes(32).toString("base64url");
const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (created.error) throw created.error;
const userId = created.data.user.id;

const jar = new Map();
const member = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  cookies: {
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    setAll: (entries) => entries.forEach(({ name, value }) => jar.set(name, value)),
  },
});
const login = await member.auth.signInWithPassword({ email, password });
if (login.error) throw login.error;

const journal = await admin.from("journal_entries").insert({ user_id: userId, body: "Delete from HTTP test" });
if (journal.error) throw journal.error;

for (const [bucket, path] of [
  ["threads_media", `${userId}/${id}.png`],
  ["articles_media", `${userId}/2026-12-10/${id}.png`],
]) {
  const uploaded = await admin.storage.from(bucket).upload(path, Buffer.from("test media"), { contentType: "image/png" });
  if (uploaded.error) throw uploaded.error;
}

const endpoint = "http://localhost:3100/api/auth/delete-account";
const response = await fetch(endpoint, {
  method: "POST",
  headers: {
    Origin: "http://localhost:3100",
    Cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; "),
    "x-mym-acknowledge": "DELETE_MY_ACCOUNT",
  },
});
const body = await response.json().catch(() => null);
assert.equal(response.status, 200, JSON.stringify(body));
assert.equal(body?.success, true);

const auth = await admin.auth.admin.getUserById(userId);
assert.ok(auth.error || !auth.data.user, "Auth user must be gone");
const journals = await admin.from("journal_entries").select("id").eq("user_id", userId);
if (journals.error) throw journals.error;
assert.equal(journals.data.length, 0);
for (const bucket of ["threads_media", "articles_media"]) {
  const listed = await admin.storage.from(bucket).list(userId);
  if (listed.error) throw listed.error;
  assert.equal(listed.data.length, 0, `${bucket} folder must be empty`);
}

console.log("Self-service HTTP deletion removed the test login, journal, and owned storage files.");
