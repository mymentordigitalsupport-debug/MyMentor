import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
const testProject = host === "xlwopbfirypejwkknhhd.supabase.co";
assert.ok(testProject || host === "sqybaxalddbrglnxvxpx.supabase.co", "Unexpected Supabase project");
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

for (const slug of ["from-addicts-to-leaders", "protecting-the-next-generation"]) {
  const { data: course, error: courseError } = await admin.from("courses")
    .select("id,is_published").eq("slug", slug).single();
  if (courseError) throw courseError;
  const { data: versions, error: versionError } = await admin.from("course_versions")
    .select("id,status").eq("course_id", course.id);
  if (versionError) throw versionError;
  const ids = versions.map((version) => version.id);
  const { data: chapters, error: chapterError } = await admin.from("chapters")
    .select("id,is_published").in("course_version_id", ids);
  if (chapterError) throw chapterError;
  const { data: lessons, error: lessonError } = await admin.from("lessons")
    .select("id,is_published").in("chapter_id", chapters.map((chapter) => chapter.id));
  if (lessonError) throw lessonError;
  const status = {
    slug,
    coursePublished: course.is_published,
    publishedVersions: versions.filter((version) => version.status === "published").length,
    publishedChapters: chapters.filter((chapter) => chapter.is_published).length,
    publishedLessons: lessons.filter((lesson) => lesson.is_published).length,
    totalLessons: lessons.length,
  };
  if (testProject) {
    assert.equal(status.coursePublished, false);
    assert.equal(status.publishedVersions, 0);
    assert.equal(status.publishedChapters, 0);
    assert.equal(status.publishedLessons, 0);
  }
  console.log(JSON.stringify({ project: testProject ? "test" : "production", ...status }));
}
