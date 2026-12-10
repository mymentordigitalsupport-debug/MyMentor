import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(new URL(url).hostname, "xlwopbfirypejwkknhhd.supabase.co", "Use only the approved test project");

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const email = `sequence-qa-${randomUUID()}@example.com`;
const password = randomBytes(32).toString("base64url");

const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
if (created.error) throw created.error;
const userId = created.data.user.id;

const member = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const login = await member.auth.signInWithPassword({ email, password });
if (login.error) throw login.error;

const versionResult = await admin.from("course_versions")
  .select("id,course_id")
  .eq("guidance_path", "christian")
  .eq("status", "published")
  .order("created_at")
  .limit(1)
  .single();
if (versionResult.error) throw versionResult.error;
const versionId = versionResult.data.id;

const chaptersResult = await admin.from("chapters")
  .select("id,sort_order")
  .eq("course_version_id", versionId)
  .eq("is_published", true)
  .order("sort_order")
  .limit(2);
if (chaptersResult.error) throw chaptersResult.error;
assert.equal(chaptersResult.data.length, 2);
const [firstChapter, secondChapter] = chaptersResult.data;

const lessonsResult = await admin.from("lessons")
  .select("id,chapter_id,sort_order")
  .in("chapter_id", [firstChapter.id, secondChapter.id])
  .eq("is_published", true)
  .order("sort_order");
if (lessonsResult.error) throw lessonsResult.error;
const firstLessons = lessonsResult.data.filter((lesson) => lesson.chapter_id === firstChapter.id);
const secondLesson = lessonsResult.data.find((lesson) => lesson.chapter_id === secondChapter.id);
assert.ok(firstLessons.length >= 2 && secondLesson);

const entitlement = await admin.from("course_entitlements").insert({
  user_id: userId,
  course_version_id: versionId,
  access_level: "full_course",
  active: true,
});
if (entitlement.error) throw entitlement.error;

async function visibleBlocks(lessonId) {
  const result = await member.from("lesson_content_blocks")
    .select("id")
    .eq("lesson_id", lessonId);
  if (result.error) throw result.error;
  return result.data.length;
}

assert.ok(await visibleBlocks(firstLessons[0].id) > 0, "First lesson should be readable");
assert.equal(await visibleBlocks(firstLessons[1].id), 0, "Second lesson should be locked");
assert.equal(await visibleBlocks(secondLesson.id), 0, "Later chapter should be locked");

const jumped = await member.from("user_lesson_progress").insert({
  user_id: userId,
  lesson_id: secondLesson.id,
  status: "completed",
  completed_at: new Date().toISOString(),
});
assert.ok(jumped.error, "Direct completion of a later chapter must fail");

const completed = await member.from("user_lesson_progress").insert({
  user_id: userId,
  lesson_id: firstLessons[0].id,
  status: "completed",
  completed_at: new Date().toISOString(),
});
if (completed.error) throw completed.error;
assert.ok(await visibleBlocks(firstLessons[1].id) > 0, "Next lesson should unlock after completion");
assert.equal(await visibleBlocks(secondLesson.id), 0, "Later chapter remains locked");

const marker = `test/sequence-${randomUUID()}.mp3`;
const media = await admin.from("mentor_media").insert({ media_type: "audio", title: "Test metadata", media_url: marker });
if (media.error) throw media.error;
const anonymous = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const anonymousRead = await anonymous.from("mentor_media").select("id").eq("media_url", marker);
assert.ok(anonymousRead.error || anonymousRead.data.length === 0, "Anonymous media metadata must be denied");

console.log("Test-project sequence, progress write, and anonymous metadata checks passed.");
