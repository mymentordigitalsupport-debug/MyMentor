import { DesktopSidebar } from "@/components/layout/DesktopSidebar";
import { MemberThemeProvider } from "@/components/layout/MemberThemeProvider";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Metadata } from "next";
import "@/components/today/member-dashboard.css";
import "@/components/course/course-dashboard.css";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: entitlement }, { data: profile }] = user ? await Promise.all([
    supabase.from("course_entitlements").select("id").eq("user_id", user.id).eq("active", true).limit(1).maybeSingle(),
    supabase.from("profiles").select("role").eq("user_id", user.id).maybeSingle(),
  ]) : [{ data: null }, { data: null }];

  if (user && profile?.role === "user" && !entitlement) {
    return <MemberThemeProvider><main className="member-main">{children}</main></MemberThemeProvider>;
  }

  return (
    <MemberThemeProvider>
    <div className="member-shell">
      <a className="member-skip-link" href="#member-content">Skip to content</a>
      <DesktopSidebar />

      <div className="member-workspace">
        <main id="member-content" className="member-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
    </MemberThemeProvider>
  );
}
