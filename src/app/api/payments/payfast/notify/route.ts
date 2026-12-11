import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { notifyPaymentChange } from "@/lib/payment-email";
import { confirmPayfastItn, getPayfastConfig, isPayfastSourceIp, parsePayfastItn, parseZarCents, validPayfastSignature } from "@/lib/payfast";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const config = getPayfastConfig();
  if (!config) return new Response("Unavailable", { status: 503 });
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/x-www-form-urlencoded")) {
    return new Response("Invalid content type", { status: 415 });
  }
  const sourceIp = request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-forwarded-for");
  if (!isPayfastSourceIp(sourceIp)) return new Response("Invalid source", { status: 403 });
  const parsed = parsePayfastItn(await request.text());
  if (!parsed || !validPayfastSignature(parsed.paramString, parsed.data.signature, config.passphrase)) {
    return new Response("Invalid signature", { status: 400 });
  }
  const data = parsed.data;
  const amountCents = parseZarCents(data.amount_gross ?? "");
  if (data.merchant_id !== config.merchantId || !UUID.test(data.m_payment_id ?? "")
    || !/^\d{1,30}$/.test(data.pf_payment_id ?? "") || amountCents === null
    || !["COMPLETE", "CANCELLED"].includes(data.payment_status ?? "")) {
    return new Response("Invalid payment", { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return new Response("Unavailable", { status: 503 });
  const { data: payment, error } = await admin.from("payment_requests")
    .select("id,provider,amount_cents,payment_reference")
    .eq("id", data.m_payment_id).maybeSingle();
  if (error) {
    console.error("[payfast] payment lookup failed", { orderId: data.m_payment_id, code: error.code });
    return new Response("Database unavailable", { status: 503 });
  }
  if (!payment || payment.provider !== "payfast" || payment.amount_cents !== amountCents
    || payment.payment_reference !== data.custom_str1) {
    return new Response("Payment mismatch", { status: 400 });
  }

  try {
    if (!await confirmPayfastItn(config, parsed.paramString)) {
      console.error("[payfast] server confirmation failed", { orderId: data.m_payment_id });
      return new Response("Verification failed", { status: 400 });
    }
  } catch {
    console.error("[payfast] server confirmation unavailable", { orderId: data.m_payment_id });
    return new Response("Verification unavailable", { status: 503 });
  }

  const recorded = await admin.rpc("record_payfast_notification", {
    p_payment_id: payment.id,
    p_payfast_payment_id: data.pf_payment_id,
    p_amount_cents: amountCents,
    p_status: data.payment_status,
  });
  if (recorded.error) {
    console.error("[payfast] notification record failed", { orderId: data.m_payment_id, code: recorded.error.code });
    return new Response("Payment could not be recorded", { status: 503 });
  }
  if (data.payment_status === "COMPLETE" && recorded.data?.changed === true) {
    await notifyPaymentChange(admin, payment.id, "paymentPayfastApproved");
  }
  return new Response("OK", { status: 200 });
}
