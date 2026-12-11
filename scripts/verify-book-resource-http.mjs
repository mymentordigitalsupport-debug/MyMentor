import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const project = new URL(url).hostname;
const testProject = project === "xlwopbfirypejwkknhhd.supabase.co";
assert.ok(testProject || project === "sqybaxalddbrglnxvxpx.supabase.co", "Unexpected Supabase project");
const qa = testProject
  ? JSON.parse(readFileSync(new URL("../tests/.payfast-qa-credentials.json", import.meta.url), "utf8"))
  : JSON.parse(readFileSync(new URL("../tests/.mobile-qa-credentials.json", import.meta.url), "utf8")).member;
assert.ok(qa?.email && qa?.password && qa?.userId, "Missing QA member credentials");
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: entitlements, error: entitlementError } = await admin.from("course_entitlements").select("id")
  .eq("user_id", qa.userId).eq("access_level", "full_course").eq("active", true).limit(1);
if (entitlementError) throw entitlementError;
assert.equal(Boolean(entitlements?.length), !testProject, "Unexpected QA member full-course access");

const origin = "http://localhost:3104";
let logs = "";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", "3104"], {
  cwd: process.cwd(),
  env: { ...process.env, MYMENTOR_NEXT_DIST_DIR: ".next-book-preview", NEXT_PUBLIC_SITE_URL: origin },
  stdio: ["ignore", "pipe", "pipe"],
});
for (const stream of [server.stdout, server.stderr]) stream.on("data", (chunk) => { logs = (logs + chunk.toString()).slice(-3000); });

async function resourcesHtml(credentials) {
  const jar = new Map();
  const member = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (entries) => entries.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const login = await member.auth.signInWithPassword({ email: credentials.email, password: credentials.password });
  if (login.error) throw login.error;
  assert.equal(login.data.user.id, credentials.userId);
  const response = await fetch(`${origin}/resources`, {
    headers: { Cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") },
  });
  assert.equal(response.status, 200, "QA account must reach resources page");
  {
    const cookies = [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
    const coursePage = await fetch(`${origin}/course`, { headers: { Cookie: cookies } });
    assert.equal(coursePage.status, 200, "Published course dashboard must load");
    const { data: drafts, error: draftError } = await admin.from("courses")
      .select("id,slug,is_published")
      .in("slug", ["from-addicts-to-leaders", "protecting-the-next-generation"]);
    if (draftError) throw draftError;
    assert.equal(drafts?.length, 2, "Both sample book course records must exist");
    for (const draft of drafts) {
      assert.equal(draft.is_published, false, `${draft.slug} must be unpublished`);
      const direct = await fetch(`${origin}/course/${draft.id}`, { headers: { Cookie: cookies } });
      const directHtml = await direct.text();
      assert.ok(direct.status === 404 || directHtml.includes("NEXT_HTTP_ERROR_FALLBACK;404") || directHtml.includes("This page could not be found"),
        `${draft.slug} direct course URL must stay unavailable (${direct.status}, ${direct.url})`);
    }
  }
  return response.text();
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error(`Next dev server exited early: ${logs}`);
    try {
      const response = await fetch(`${origin}/api/mentor-chat`);
      if (response.ok) { ready = true; break; }
    } catch { /* Starting. */ }
    await delay(1000);
  }
  if (!ready) throw new Error(`Next dev server did not start: ${logs}`);

  const html = await resourcesHtml(qa);
  for (const title of ["Uprooting Drug Abuse", "From Addicts to Leaders", "Protecting the Next Generation"]) {
    assert.ok(html.includes(title), `${title} missing from resources page`);
    if (!testProject) assert.ok(html.includes(`aria-label="Download ${title} PDF"`), `${title} download link missing`);
  }
  const downloadCount = (html.match(/Download PDF/g) ?? []).length;
  if (testProject) {
    assert.equal(downloadCount, 0, "Unpaid QA member must not see PDF download links");
    assert.ok((html.match(/Available after full payment/g) ?? []).length >= 3, "Books must appear locked");
    console.log("Test QA member sees three locked books and no download links.");
  } else {
    assert.ok(downloadCount >= 3, "Three PDF download links must be visible");
    console.log("Full-access QA member sees all three PDF downloads on the resources page.");
  }
} finally {
  server.kill();
}
