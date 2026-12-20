"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { RegisterForm } from "@/components/auth/RegisterForm";

export function InvitationRegistration() {
  const token = useRef<string | null>(null);
  const [valid, setValid] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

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
      setValid(body.valid === true);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not check the invitation.");
    });
    return () => controller.abort();
  }, [attempt]);

  if (error) {
    return <div className="signup-load-error">
      <p role="alert">{error}</p>
      <div className="flex flex-wrap gap-4">
        {token.current && <button type="button" className="signup-text-button" onClick={() => { setError(""); setAttempt((value) => value + 1); }}>Check again</button>}
        <Link href="/login" className="signup-text-button">Sign in</Link>
      </div>
    </div>;
  }
  if (valid && token.current) return <RegisterForm invitationToken={token.current} />;
  return <p className="signup-loading" role="status">Checking your invitation…</p>;
}
