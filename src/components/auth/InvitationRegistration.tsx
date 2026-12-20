"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function InvitationRegistration() {
  const token = useRef<string | null>(null);
  const [status, setStatus] = useState<"checking" | "signed-in" | "ready">("checking");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  useEffect(() => {
    if (window.location.hash) {
      token.current = window.location.hash.slice(1);
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    if (!token.current) {
      setError("Open the original invitation link to continue.");
      return;
    }

    const controller = new AbortController();
    void fetch("/api/auth/course-invitation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "validate", token: token.current }),
      signal: controller.signal,
    }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      if (body.valid !== true) throw new Error("Could not check the invitation.");
      setStatus(body.signedIn === true ? "signed-in" : "ready");
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not check the invitation.");
    });
    return () => controller.abort();
  }, [attempt]);

  async function signOutAndContinue() {
    setSigningOut(true);
    setSignOutError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signOut({ scope: "local" });
      if (authError) throw authError;
      setStatus("checking");
      setAttempt((value) => value + 1);
    } catch {
      setSignOutError("Could not sign out. Try again or open the original invitation in a private window.");
    } finally {
      setSigningOut(false);
    }
  }

  if (error) {
    return <div className="signup-load-error">
      <p role="alert">{error}</p>
      <div className="flex flex-wrap gap-4">
        {token.current && <button type="button" className="signup-text-button" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Check again</button>}
        <Link href="/login" className="signup-text-button">Sign in</Link>
      </div>
    </div>;
  }
  if (status === "signed-in") {
    return <div className="signup-load-error">
      <p>This link is valid. You’re signed in to MyMentor. Sign out in this browser to create a new account with this invitation.</p>
      <button type="button" className="signup-primary" onClick={signOutAndContinue} disabled={signingOut}>
        {signingOut ? "Signing out…" : "Sign out and continue"}
      </button>
      {signOutError && <p role="alert">{signOutError}</p>}
    </div>;
  }
  if (status === "ready" && token.current) return <RegisterForm invitationToken={token.current} />;
  return <p className="signup-loading" role="status">Checking your invitation…</p>;
}
