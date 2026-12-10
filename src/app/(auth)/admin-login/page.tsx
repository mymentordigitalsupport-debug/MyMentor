import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { MemberAuthShell } from "@/components/auth/MemberAuthShell";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import "../login/login.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Admin Sign In" };

export default async function AdminLoginPage() {
  const supabaseConfigured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const supabase = supabaseConfigured ? await createSupabaseServerClient() : null;
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  if (user?.id && supabase) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    const role = (user.app_metadata?.role as string | undefined) ?? profile?.role ?? null;
    redirect(role === "admin" ? "/admin" : "/today");
  }

  return (
    <MemberAuthShell>
      <LoginForm mode="admin" />
      <div className="login-divider"><span /> <p>New to MyMentor?</p> <span /></div>
      <Link href="/register" className="login-create-account">Create an account <ArrowRight size={23} aria-hidden="true" /></Link>
    </MemberAuthShell>
  );
}
