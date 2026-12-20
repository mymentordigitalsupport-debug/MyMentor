import { OnboardingShell, type OnboardingJourney, type OnboardingProfile } from "@/components/onboarding/OnboardingShell";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import type { GuidancePath, MoodValue } from "@/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Getting Started",
  robots: { index: false, follow: false },
};

export default async function OnboardingPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const admin = createSupabaseAdminClient();
  if (!admin) redirect("/login");

  const [{ data: profile, error: profileError }, { data: entitlements, error: entitlementError }] = await Promise.all([
    supabase.from("profiles")
      .select("display_name,username,anonymous_name,is_anonymous,personal_goal,mood_baseline,onboarding_completed,selected_course_id,preferred_guidance_path")
      .eq("user_id", user.id).maybeSingle(),
    admin.from("course_entitlements").select("course_version_id,access_level")
      .eq("user_id", user.id).eq("active", true).limit(10),
  ]);
  if (profileError || !profile) throw profileError ?? new Error("Member profile not found.");
  if (entitlementError) throw entitlementError;
  const entitlement = entitlements?.find((item) => item.access_level === "full_course") ?? entitlements?.[0] ?? null;
  if (profile.onboarding_completed) redirect(entitlement ? "/today" : "/payments");

  const guidancePath = profile.preferred_guidance_path === "christian" ? "christian" : "religious";
  let selectedCourseId = profile.selected_course_id;
  if (!selectedCourseId) {
    const { data: defaultCourse, error: defaultCourseError } = await admin
      .from("courses")
      .select("id")
      .eq("slug", "uprooting-drug-abuse")
      .maybeSingle();
    if (defaultCourseError) throw defaultCourseError;
    selectedCourseId = defaultCourse?.id ?? null;
  }
  const versionQuery = admin.from("course_versions").select("id,course_id,title,guidance_path");
  const { data: version, error: versionError } = entitlement
    ? await versionQuery.eq("id", entitlement.course_version_id).maybeSingle()
    : await versionQuery.eq("course_id", selectedCourseId ?? "").eq("guidance_path", guidancePath).eq("status", "published").maybeSingle();
  if (versionError || !version) throw versionError ?? new Error("Approved course version not found.");

  const { data: course, error: courseError } = await admin.from("courses").select("title").eq("id", version.course_id).single();
  if (courseError || !course) throw courseError ?? new Error("Approved course not found.");

  const journey: OnboardingJourney = {
    courseId: version.course_id,
    versionId: version.id,
    title: course.title,
    guidancePath: version.guidance_path as GuidancePath,
    accessLevel: (entitlement?.access_level as OnboardingJourney["accessLevel"]) ?? null,
    hasPaidAccess: Boolean(entitlement),
  };
  let displayName = profile.username || profile.display_name;
  if (!displayName) {
    const { data: invitation, error } = await admin.from("course_invitations")
      .select("redeemed_by").eq("redeemed_by", user.id).limit(1).maybeSingle();
    if (error) throw error;
    displayName = invitation ? "" : user.email?.split("@")[0] || "";
  }
  const initialProfile: OnboardingProfile = {
    displayName,
    anonymousName: profile.anonymous_name,
    isAnonymous: Boolean(profile.is_anonymous),
    goal: profile.personal_goal ?? "",
    mood: (profile.mood_baseline as MoodValue | null) ?? null,
  };

  return <OnboardingShell journey={journey} profile={initialProfile} />;
}
