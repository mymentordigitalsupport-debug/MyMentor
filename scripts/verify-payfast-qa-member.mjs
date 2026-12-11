import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const credentials = JSON.parse(readFileSync(new URL("../tests/.payfast-qa-credentials.json", import.meta.url), "utf8"));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(new URL(url).hostname, "xlwopbfirypejwkknhhd.supabase.co", "Use only the separate test project");
const member = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const login = await member.auth.signInWithPassword({ email: credentials.email, password: credentials.password });
if (login.error) throw login.error;
assert.equal(login.data.user.id, credentials.userId);
const profile = await member.from("profiles").select("role,status,onboarding_completed")
  .eq("user_id", credentials.userId).single();
if (profile.error) throw profile.error;
assert.equal(profile.data.role, "user");
assert.equal(profile.data.status, "active");
assert.equal(profile.data.onboarding_completed, true);
console.log("Test QA member login and profile passed.");
