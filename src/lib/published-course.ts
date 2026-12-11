import { createSupabaseServerClient } from "@/lib/supabase/server";

type MemberClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function hasPublishedCourseVersion(client: MemberClient, versionId: string, courseId: string) {
  const { data: version, error: versionError } = await client.from("course_versions")
    .select("course_id")
    .eq("id", versionId)
    .eq("course_id", courseId)
    .eq("status", "published")
    .maybeSingle();
  if (versionError || !version) return false;
  const { data: course, error: courseError } = await client.from("courses")
    .select("id")
    .eq("id", courseId)
    .eq("is_published", true)
    .maybeSingle();
  return !courseError && Boolean(course);
}
