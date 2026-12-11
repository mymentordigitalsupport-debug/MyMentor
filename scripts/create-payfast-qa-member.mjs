import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const credentialsPath = new URL("../tests/.payfast-qa-credentials.json", import.meta.url);
const email = "theov2@gmail.com";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(new URL(url).hostname, "xlwopbfirypejwkknhhd.supabase.co", "Use only the separate test project");
assert.ok(process.env.SUPABASE_SERVICE_ROLE_KEY, "Missing test service role key");
assert.equal(existsSync(credentialsPath), false, "QA credentials already exist; do not replace them");

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let page = 1;
while (true) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  assert.equal(data.users.some((user) => user.email?.toLowerCase() === email), false,
    "That email already exists in the test project; do not reset an existing account");
  if (data.users.length < 1000) break;
  page += 1;
}

const password = randomBytes(24).toString("base64url");
const created = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { display_name: "PayFast QA Member", full_name: "PayFast QA Member" },
});
if (created.error || !created.data.user) throw created.error ?? new Error("QA account creation failed");
const userId = created.data.user.id;

try {
  const { error: profileError } = await admin.from("profiles").update({
    role: "user",
    status: "active",
    display_name: "PayFast QA Member",
    onboarding_completed: true,
    onboarding_completed_at: new Date().toISOString(),
  }).eq("user_id", userId);
  if (profileError) throw profileError;

  const { data: profile, error: readError } = await admin.from("profiles")
    .select("role,status,onboarding_completed").eq("user_id", userId).single();
  if (readError) throw readError;
  assert.equal(profile.role, "user");
  assert.equal(profile.status, "active");
  assert.equal(profile.onboarding_completed, true);

  writeFileSync(credentialsPath, JSON.stringify({ email, password, userId, project: "test" }, null, 2), {
    encoding: "utf8", mode: 0o600, flag: "wx",
  });
  console.log("Created test QA member. Credentials saved in ignored tests/.payfast-qa-credentials.json.");
} catch (error) {
  const removed = await admin.auth.admin.deleteUser(userId);
  if (removed.error) console.error("QA account cleanup failed:", removed.error.message);
  throw error;
}
