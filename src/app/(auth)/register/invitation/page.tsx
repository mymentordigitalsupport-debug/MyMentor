import { Suspense } from "react";
import type { Metadata } from "next";
import { InvitationRegistration } from "@/components/auth/InvitationRegistration";
import { MemberAuthShell } from "@/components/auth/MemberAuthShell";
import "../../login/login.css";
import "../member-register.css";

export const metadata: Metadata = { title: "Course Invitation", referrer: "no-referrer" };

export default function InvitationPage() {
  return (
    <MemberAuthShell mode="register" title="Your course invitation" description="Full access to Uprooting Drug Abuse. No payment required.">
      <Suspense fallback={<p className="signup-loading" role="status">Checking your invitation…</p>}>
        <InvitationRegistration />
      </Suspense>
    </MemberAuthShell>
  );
}
