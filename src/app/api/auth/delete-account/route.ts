import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasTrustedOrigin, takeRateLimit } from "@/lib/security";
import { deleteAccountCompletely } from "@/lib/account-deletion";

export async function POST(request: Request) {
  if (!hasTrustedOrigin(request) || request.headers.get("x-mym-acknowledge") !== "DELETE_MY_ACCOUNT") {
    return NextResponse.json({ error: "Account deletion was not confirmed." }, { status: 403 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!await takeRateLimit(`delete-account:${user.id}`, 3600, 3)) {
    return NextResponse.json({ error: "Please wait before trying again." }, { status: 429 });
  }

  try {
    await deleteAccountCompletely(user.id, user.email ?? null);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Account deletion failed." }, { status: 500 });
  }

  await supabase.auth.signOut();

  return NextResponse.json({ success: true });
}
