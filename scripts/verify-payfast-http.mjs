import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(new URL(url).hostname, "xlwopbfirypejwkknhhd.supabase.co", "Use only the separate test project");
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const origin = "http://localhost:3102";
const id = randomUUID();
const email = `payfast-http-${id}@example.test`;
const password = randomUUID();
const jar = new Map();
const paymentIds = [];
let userId;
let addedBankSettings = false;
let logs = "";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", "3102"], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    VERCEL_ENV: "preview",
    NEXT_PUBLIC_SITE_URL: origin,
    PAYFAST_MODE: "sandbox",
    PAYFAST_MERCHANT_ID: "10000100",
    PAYFAST_MERCHANT_KEY: "test-merchant-key",
    PAYFAST_PASSPHRASE: "local-test-passphrase",
    PAYFAST_SITE_URL: "https://preview.example.test",
    MYMENTOR_NEXT_DIST_DIR: ".next-payment-preview",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
for (const stream of [server.stdout, server.stderr]) {
  stream.on("data", (chunk) => { logs = (logs + chunk.toString()).slice(-4_000); });
}

async function request(path, options = {}) {
  const response = await fetch(`${origin}${path}`, {
    ...options,
    headers: {
      Origin: origin,
      Cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; "),
      ...(options.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error(`Next dev server exited early: ${logs}`);
    try {
      const response = await fetch(`${origin}/api/payments/requests`);
      if (response.status === 401) { ready = true; break; }
    } catch { /* Compiling or listening. */ }
    await delay(1_000);
  }
  if (!ready) throw new Error(`Next dev server did not start: ${logs}`);

  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) throw created.error ?? new Error("Could not create QA user");
  userId = created.data.user.id;
  const member = createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (entries) => entries.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const login = await member.auth.signInWithPassword({ email, password });
  if (login.error) throw login.error;

  const overview = await request("/api/payments/requests");
  assert.equal(overview.status, 200, JSON.stringify(overview.body));
  assert.equal(overview.body.payfastAvailable, true);

  const start = await request("/api/payments/requests", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productCode: "chapter_1", method: "payfast" }),
  });
  assert.equal(start.status, 201, JSON.stringify(start.body));
  paymentIds.push(start.body.payment.id);
  assert.equal(start.body.payment.provider, "payfast");
  assert.equal(start.body.checkout.action, "https://sandbox.payfast.co.za/eng/process");
  assert.equal(start.body.checkout.fields.amount, "29.00");
  assert.equal(start.body.checkout.fields.m_payment_id, start.body.payment.id);
  assert.equal("passphrase" in start.body.checkout.fields, false);

  const retry = await request("/api/payments/requests", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productCode: "chapter_1", method: "payfast" }),
  });
  assert.equal(retry.status, 200, JSON.stringify(retry.body));
  assert.equal(retry.body.payment.id, start.body.payment.id);
  assert.equal(retry.body.checkout.fields.signature, start.body.checkout.fields.signature);

  const submitProof = await request(`/api/payments/requests/${start.body.payment.id}/submit`, { method: "POST" });
  assert.equal(submitProof.status, 409, "PayFast must not accept EFT proof submission");
  const invalidItn = await fetch(`${origin}/api/payments/payfast/notify`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "x-vercel-forwarded-for": "197.97.145.144" },
    body: `m_payment_id=${start.body.payment.id}&merchant_id=10000100&amount_gross=29.00&payment_status=COMPLETE&pf_payment_id=12345&signature=00000000000000000000000000000000`,
  });
  assert.equal(invalidItn.status, 400);
  const unchanged = await admin.from("payment_requests").select("status").eq("id", start.body.payment.id).single();
  if (unchanged.error) throw unchanged.error;
  assert.equal(unchanged.data.status, "pending", "invalid ITN must not unlock access");

  const cancel = await request(`/api/payments/requests/${start.body.payment.id}/cancel`, { method: "POST" });
  assert.equal(cancel.status, 200, JSON.stringify(cancel.body));

  const existingBank = await admin.from("payment_settings").select("id").limit(1).maybeSingle();
  if (existingBank.error) throw existingBank.error;
  if (!existingBank.data) {
    const inserted = await admin.from("payment_settings").insert({ id: true, bank_name: "QA Bank", account_holder: "QA Only", account_number: "000000000", is_active: true });
    if (inserted.error) throw inserted.error;
    addedBankSettings = true;
  }
  const eft = await request("/api/payments/requests", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productCode: "chapter_1", method: "eft" }),
  });
  assert.equal(eft.status, 201, JSON.stringify(eft.body));
  paymentIds.push(eft.body.payment.id);
  assert.equal(eft.body.payment.provider, "eft");
  assert.ok(eft.body.bank?.bank_name);
  const cancelEft = await request(`/api/payments/requests/${eft.body.payment.id}/cancel`, { method: "POST" });
  assert.equal(cancelEft.status, 200, JSON.stringify(cancelEft.body));

  console.log("HTTP PayFast creation/retry, invalid ITN, proof denial, cancellation, and EFT regression passed.");
} finally {
  for (const paymentId of paymentIds) await admin.from("payment_requests").delete().eq("id", paymentId);
  if (addedBankSettings) await admin.from("payment_settings").delete().eq("id", true);
  if (userId) {
    const removed = await admin.auth.admin.deleteUser(userId);
    if (removed.error) console.error("QA cleanup failed:", removed.error.message);
  }
  server.kill();
}
