import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || new URL(url).hostname !== "xlwopbfirypejwkknhhd.supabase.co" || !key || !anonKey) {
  throw new Error("This test runs only against the separate Supabase test project.");
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const createdPayments = [];
const userIds = [];
let member;
let supersededPaymentId;

async function query(result) {
  const { data, error } = await result;
  if (error) throw error;
  return data;
}

try {
  for (let index = 0; index < 2; index++) {
    const email = `payfast-qa-${randomUUID()}@example.test`;
    const password = randomUUID();
    const user = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (user.error || !user.data.user) throw user.error ?? new Error("Could not create QA user");
    userIds.push(user.data.user.id);
    if (index === 0) {
      member = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const login = await member.auth.signInWithPassword({ email, password });
      if (login.error) throw login.error;
    }
  }
  const version = await query(db.from("course_versions").select("id").limit(1).single());
  const chapter = await query(db.from("chapters").select("id").eq("course_version_id", version.id).order("sort_order").limit(1).single());
  const products = await query(db.from("payment_products").select("code,amount_cents").in("code", ["chapter_1", "full_course_upgrade", "full_course"]));
  assert.equal(products.length, 3);
  const chapterProduct = products.find((row) => row.code === "chapter_1");
  const forged = await member.from("payment_requests").insert({
    user_id: userIds[0], product_code: "chapter_1", provider: "payfast",
    course_version_id: version.id, chapter_id: chapter.id,
    amount_cents: chapterProduct.amount_cents, payment_reference: `QA-${randomUUID()}`, status: "pending",
  });
  assert.ok(forged.error, "member must not create PayFast orders through the Data API");

  for (const [index, code] of ["chapter_1", "full_course_upgrade", "full_course"].entries()) {
    const product = products.find((row) => row.code === code);
    const userId = index === 2 ? userIds[1] : userIds[0];
    const payment = await query(db.from("payment_requests").insert({
      user_id: userId,
      product_code: code,
      provider: "payfast",
      course_version_id: version.id,
      chapter_id: code === "chapter_1" ? chapter.id : null,
      amount_cents: product.amount_cents,
      payment_reference: `QA-${randomUUID()}`,
      status: index === 2 ? "cancelled" : "pending",
    }).select("id").single());
    createdPayments.push(payment.id);
    if (index === 2) {
      const eft = await query(db.from("payment_requests").insert({
        user_id: userId, product_code: code, provider: "eft",
        course_version_id: version.id, chapter_id: null,
        amount_cents: product.amount_cents, payment_reference: `QA-${randomUUID()}`, status: "pending",
      }).select("id").single());
      supersededPaymentId = eft.id;
      createdPayments.push(eft.id);
    }
    if (index === 0) {
      const forgedStatus = await member.from("payment_requests").update({ status: "approved" }).eq("id", payment.id);
      assert.ok(forgedStatus.error, "member must not approve own PayFast order");
    }
    const args = { p_payment_id: payment.id, p_payfast_payment_id: String(900000 + index), p_amount_cents: product.amount_cents, p_status: "COMPLETE" };
    const wrongAmount = await db.rpc("record_payfast_notification", { ...args, p_amount_cents: product.amount_cents + 100 });
    assert.ok(wrongAmount.error, "changed amount must be rejected");
    const completed = await query(db.rpc("record_payfast_notification", args));
    assert.equal(completed.changed, true);
    const duplicate = await query(db.rpc("record_payfast_notification", args));
    assert.equal(duplicate.changed, false, "duplicate ITN must be idempotent");
    const row = await query(db.from("payment_requests").select("status,payfast_payment_id").eq("id", payment.id).single());
    assert.equal(row.status, "approved");
    assert.equal(row.payfast_payment_id, args.p_payfast_payment_id);
    const audit = await query(db.from("payment_audit_log").select("id").eq("payment_request_id", payment.id).eq("action", "payfast_complete"));
    assert.equal(audit.length, 1);
  }
  const entitlements = await query(db.from("course_entitlements").select("access_level,chapter_id").eq("user_id", userIds[0]).eq("active", true));
  assert.equal(entitlements.filter((row) => row.access_level === "chapter_1").length, 1);
  assert.equal(entitlements.filter((row) => row.access_level === "full_course").length, 1);
  const fullCourse = await query(db.from("course_entitlements").select("access_level").eq("user_id", userIds[1]).eq("active", true));
  assert.equal(fullCourse.filter((row) => row.access_level === "full_course").length, 1);
  const superseded = await query(db.from("payment_requests").select("status").eq("id", supersededPaymentId).single());
  assert.equal(superseded.status, "cancelled", "late PayFast payment must close a newer unpaid EFT request");
  console.log("PayFast R29, R50, R79, amount rejection, duplicate ITN, and late completion passed.");
} finally {
  for (const userId of userIds) {
    await db.from("course_entitlements").delete().eq("user_id", userId);
    await db.from("user_course_enrollments").delete().eq("user_id", userId);
  }
  for (const id of createdPayments) await db.from("payment_requests").delete().eq("id", id);
  for (const userId of userIds) {
    const removed = await db.auth.admin.deleteUser(userId);
    if (removed.error) console.error("QA user cleanup needs review:", removed.error.message);
  }
}
