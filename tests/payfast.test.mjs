import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { confirmPayfastItn, createPayfastCheckout, getPayfastConfig, isPayfastSourceIp, parsePayfastItn, parseZarCents, validPayfastSignature } from "../src/lib/payfast.ts";

const config = {
  merchantId: "10000100",
  merchantKey: "46f0cd694581a",
  passphrase: "test passphrase",
  mode: "sandbox",
  siteUrl: "https://preview.example.com",
};

test("checkout signs the documented field order and keeps the passphrase server-side", () => {
  const checkout = createPayfastCheckout(config, {
    id: "00000000-0000-4000-8000-000000000001",
    amount_cents: 2900,
    product_code: "chapter_1",
    payment_reference: "MM-123456",
  }, "buyer+test@example.com");
  assert.equal(checkout.action, "https://sandbox.payfast.co.za/eng/process");
  assert.equal(checkout.fields.amount, "29.00");
  assert.equal(checkout.fields.notify_url, "https://preview.example.com/api/payments/payfast/notify");
  assert.equal("passphrase" in checkout.fields, false);
  const canonical = "merchant_id=10000100&merchant_key=46f0cd694581a&return_url=https%3A%2F%2Fpreview.example.com%2Fpayments%3Fpayfast%3Dreturned&cancel_url=https%3A%2F%2Fpreview.example.com%2Fpayments%3Fpayfast%3Dcancelled&notify_url=https%3A%2F%2Fpreview.example.com%2Fapi%2Fpayments%2Fpayfast%2Fnotify&email_address=buyer%2Btest%40example.com&m_payment_id=00000000-0000-4000-8000-000000000001&amount=29.00&item_name=My+Mentor+Chapter+1&custom_str1=MM-123456&passphrase=test+passphrase";
  assert.equal(checkout.fields.signature, createHash("md5").update(canonical).digest("hex"));
});

test("ITN parser rejects duplicate fields and altered signatures", () => {
  const base = "m_payment_id=00000000-0000-4000-8000-000000000001&pf_payment_id=12345&payment_status=COMPLETE&amount_gross=29.00&merchant_id=10000100&custom_str1=MM-123456";
  const signature = createHash("md5").update(`${base}&passphrase=test+passphrase`).digest("hex");
  const parsed = parsePayfastItn(`${base}&signature=${signature}`);
  assert.ok(parsed);
  assert.equal(validPayfastSignature(parsed.paramString, parsed.data.signature, config.passphrase), true);
  assert.equal(validPayfastSignature(parsed.paramString.replace("29.00", "79.00"), parsed.data.signature, config.passphrase), false);
  assert.equal(parsePayfastItn(`${base}&amount_gross=79.00&signature=${signature}`), null);
  assert.equal(parsePayfastItn(`${base}&signature=${signature}&extra=1`), null);
});

test("money and source IP checks are strict", () => {
  assert.equal(parseZarCents("29.00"), 2900);
  assert.equal(parseZarCents("50.5"), 5050);
  assert.equal(parseZarCents("79.001"), null);
  assert.equal(parseZarCents("-29.00"), null);
  assert.equal(isPayfastSourceIp("197.97.145.144"), true);
  assert.equal(isPayfastSourceIp("144.126.193.139"), true);
  assert.equal(isPayfastSourceIp("197.97.145.160"), false);
  assert.equal(isPayfastSourceIp("127.0.0.1"), false);
  assert.equal(isPayfastSourceIp("197.97.145.144, 127.0.0.1"), false);
});

test("PayFast stays disabled until safely configured", () => {
  const names = ["PAYFAST_MODE", "PAYFAST_MERCHANT_ID", "PAYFAST_MERCHANT_KEY", "PAYFAST_PASSPHRASE", "PAYFAST_SITE_URL", "VERCEL_ENV"];
  const original = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    for (const name of names) delete process.env[name];
    assert.equal(getPayfastConfig(), null);
    Object.assign(process.env, {
      PAYFAST_MODE: "sandbox", PAYFAST_MERCHANT_ID: "10000100", PAYFAST_MERCHANT_KEY: "key",
      PAYFAST_PASSPHRASE: "passphrase", PAYFAST_SITE_URL: "https://preview.example.com", VERCEL_ENV: "production",
    });
    assert.equal(getPayfastConfig(), null, "sandbox must not be active in production");
    process.env.VERCEL_ENV = "preview";
    assert.equal(getPayfastConfig()?.mode, "sandbox");
    process.env.PAYFAST_SITE_URL = "https://www.mymentor.digital";
    assert.equal(getPayfastConfig(), null, "sandbox must not grant production access");
  } finally {
    for (const name of names) {
      if (original[name] === undefined) delete process.env[name];
      else process.env[name] = original[name];
    }
  }
});

test("server confirmation must return VALID before access is granted", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, "https://sandbox.payfast.co.za/eng/query/validate");
      assert.equal(options.method, "POST");
      assert.equal(options.body, "m_payment_id=order-1&amount_gross=29.00");
      return new Response("VALID", { status: 200 });
    };
    assert.equal(await confirmPayfastItn(config, "m_payment_id=order-1&amount_gross=29.00"), true);
    globalThis.fetch = async () => new Response("INVALID", { status: 200 });
    assert.equal(await confirmPayfastItn(config, "m_payment_id=order-1&amount_gross=29.00"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
