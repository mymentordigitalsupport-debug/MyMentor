import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

assert.equal(process.argv[2], "--apply", "Use --apply to confirm publication updates");
assert.equal(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname,
  "sqybaxalddbrglnxvxpx.supabase.co", "Expected production project required");
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const expected = new Map([
  ["from-addicts-to-leaders", 21],
  ["protecting-the-next-generation", 15],
]);
const targets = [];
for (const [slug, lessonCount] of expected) {
  const { data: course, error: courseError } = await admin.from("courses")
    .select("id,slug").eq("slug", slug).single();
  if (courseError) throw courseError;
  const { data: versions, error: versionError } = await admin.from("course_versions")
    .select("id").eq("course_id", course.id);
  if (versionError) throw versionError;
  assert.equal(versions.length, 1, `${slug}: expected one version`);
  const { data: chapters, error: chapterError } = await admin.from("chapters")
    .select("id").eq("course_version_id", versions[0].id);
  if (chapterError) throw chapterError;
  assert.equal(chapters.length, 3, `${slug}: expected three chapters`);
  const chapterIds = chapters.map((chapter) => chapter.id);
  const { data: lessons, error: lessonError } = await admin.from("lessons")
    .select("id").in("chapter_id", chapterIds);
  if (lessonError) throw lessonError;
  assert.equal(lessons.length, lessonCount, `${slug}: lesson count changed; inspect before applying`);
  targets.push({ slug, courseId: course.id, versionId: versions[0].id, chapterIds, lessonIds: lessons.map((lesson) => lesson.id) });
}

for (const target of targets) {
  const steps = [
    ["lessons", "id", target.lessonIds, { is_published: false }],
    ["chapters", "id", target.chapterIds, { is_published: false }],
    ["course_versions", "id", [target.versionId], { status: "draft" }],
    ["courses", "id", [target.courseId], { is_published: false }],
  ];
  for (const [table, column, ids, values] of steps) {
    const { error } = await admin.from(table).update(values).in(column, ids);
    if (error) throw new Error(`${target.slug}: ${table} update failed (${error.code})`);
  }
  console.log(`Unpublished unfinished course, chapters, and ${target.lessonIds.length} lessons: ${target.slug}`);
}
