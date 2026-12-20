import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hashCourseInvitationToken } from "@/lib/course-invitation-token.mjs";
import { hasTrustedOrigin, requestClientKey, takeRateLimit } from "@/lib/security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const UNAVAILABLE = "This invitation is invalid, expired, revoked, used, or being registered. Reopen the original link to try again.";
const TRY_AGAIN = "Registration is temporarily unavailable. Please try again.";
const EXISTING_ACCOUNT = "This invitation is for new accounts. If you already registered, confirm your email or sign in.";
const SIGNED_IN = "You’re signed in to MyMentor. Sign out before creating a new account with this invitation.";
const headers = { "Cache-Control": "no-store" };

function failure(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers });
}

export async function POST(request: Request) {
  if (!hasTrustedOrigin(request)) return failure("Invalid request origin.", 403);
  const body = await request.json().catch(() => null);
  const tokenHash = hashCourseInvitationToken(body?.token);
  if (!tokenHash) return failure(UNAVAILABLE, 404);
  const action = body?.action;
  if (action !== "validate" && action !== "register") return failure("Invalid request.", 400);

  try {
    const admin = createSupabaseAdminClient();
    if (!admin) return failure(TRY_AGAIN, 503);
    if (!await takeRateLimit(`course-invitation:${action}:${requestClientKey(request)}`, 600, action === "validate" ? 60 : 25)) {
      return failure("Too many attempts. Please try again later.", 429);
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (action === "validate") {
      const { data, error } = await admin.rpc("course_invitation_is_open", { p_token_hash: tokenHash });
      if (error) return failure(TRY_AGAIN, 503);
      return data === true
        ? NextResponse.json({ valid: true, signedIn: Boolean(user) }, { headers })
        : failure(UNAVAILABLE, 404);
    }

    if (user) return failure(SIGNED_IN, 409);

    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || Buffer.byteLength(password) > 72 || body?.privacyAccepted !== true) {
      return failure("Enter a valid email, use a password of 8 characters or more (up to 72 bytes), and acknowledge the privacy notice.", 400);
    }

    const registrationId = randomUUID();
    const { data: reservation, error } = await admin.rpc("prepare_course_invitation", {
      p_token_hash: tokenHash,
      p_email: email,
      p_registration_id: registrationId,
    });
    if (error) return failure(TRY_AGAIN, 503);
    if (reservation === "existing_account") return failure(EXISTING_ACCOUNT, 409);
    if (reservation !== "ready") return failure(UNAVAILABLE, 409);

    try {
      const { data, error: signupError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { course_invitation_registration: registrationId } },
      });
      if (signupError?.code === "user_already_exists" || signupError?.code === "email_exists") return failure(EXISTING_ACCOUNT, 409);
      if (signupError?.code === "weak_password") return failure("Choose a stronger password and try again.", 400);
      if (signupError?.status === 429) return failure("Too many attempts. Please try again later.", 429);
      if (signupError || !data.user) return failure(TRY_AGAIN, 503);

      // Auth can return an obfuscated user for an email that already exists.
      const { data: receipt, error: receiptError } = await admin.from("course_invitations")
        .select("redeemed_by")
        .eq("registration_id", registrationId)
        .eq("redeemed_by", data.user.id)
        .maybeSingle();
      if (receiptError) return failure(TRY_AGAIN, 503);
      if (!receipt) return failure(EXISTING_ACCOUNT, 409);

      return NextResponse.json({ needsEmailConfirmation: !data.session }, { headers });
    } finally {
      // Redeemed rows are untouched. An unsuccessful signup releases the link.
      await admin.rpc("release_course_invitation", { p_registration_id: registrationId });
    }
  } catch {
    return failure(TRY_AGAIN, 503);
  }
}
