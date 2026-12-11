import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdminSession } from "@/lib/admin/guards";
import { hasTrustedOrigin } from "@/lib/security";
import { notifyPaymentChange } from "@/lib/payment-email";

const ACTIONS = new Set(["approve", "reject", "needs_resubmission"]);

export async function POST(request: Request, { params }: { params: Promise<{ paymentId: string }> }) {
  if (!hasTrustedOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const { user, role } = await requireAdminSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { paymentId } = await params;
  const body = await request.json().catch(() => null) as { action?: unknown; note?: unknown } | null;
  const action = typeof body?.action === "string" ? body.action : "";
  if (!ACTIONS.has(action)) return NextResponse.json({ error: "Invalid review action." }, { status: 400 });
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 1000) : "";
  if (action !== "approve" && !note) return NextResponse.json({ error: "Add a reason so the member knows what to do next." }, { status: 400 });
  const { data: payment, error: paymentError } = await admin.from("payment_requests").select("id,status,user_id,provider,product_code,course_version_id,chapter_id").eq("id", paymentId).maybeSingle();
  if (paymentError || !payment) return NextResponse.json({ error: "Payment request not found." }, { status: 404 });
  if (!payment.user_id) return NextResponse.json({ error: "This payment belongs to a deleted account and is retained for records only." }, { status: 409 });
  if (payment.provider !== "eft") return NextResponse.json({ error: "PayFast payments are confirmed by PayFast and cannot be reviewed here." }, { status: 409 });
  if (payment.status !== "under_review") return NextResponse.json({ error: "Only a submitted EFT proof can be reviewed." }, { status: 409 });
  if (action === "approve") {
    const { data: access, error: accessError } = await admin.from("course_entitlements")
      .select("access_level,chapter_id").eq("user_id", payment.user_id)
      .eq("course_version_id", payment.course_version_id).eq("active", true);
    if (accessError) return NextResponse.json({ error: "Unable to verify existing access." }, { status: 503 });
    const fullAccess = (access ?? []).some((row) => row.access_level === "full_course");
    const chapterAccess = (access ?? []).some((row) => row.access_level === "chapter_1" && row.chapter_id === payment.chapter_id);
    if (fullAccess || (payment.product_code === "chapter_1" && chapterAccess)
      || (payment.product_code === "full_course" && (access ?? []).some((row) => row.access_level === "chapter_1"))) {
      return NextResponse.json({ error: "This member already has course access. Reconcile the payment before approving another charge." }, { status: 409 });
    }
  }
  const { data: proof } = await admin.from("payment_proofs").select("id").eq("payment_request_id", paymentId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!proof) return NextResponse.json({ error: "This EFT request has no proof of payment." }, { status: 409 });
  const { data, error } = await admin.rpc("review_manual_payment", { p_payment_id: paymentId, p_actor_id: user.id, p_action: action, p_note: note || null });
  if (error) return NextResponse.json({ error: error.message }, { status: error.message.includes("not found") ? 404 : 409 });
  const memberNotified = await notifyPaymentChange(admin, paymentId, action === "approve" ? "paymentApproved" : action === "reject" ? "paymentRejected" : "paymentNeedsResubmission");
  return NextResponse.json({ ok: true, memberNotified, ...(data as Record<string, unknown>) });
}
