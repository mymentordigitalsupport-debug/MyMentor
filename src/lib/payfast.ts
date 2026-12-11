import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

type PayfastMode = "sandbox" | "live";
export type PayfastConfig = { merchantId: string; merchantKey: string; passphrase: string; mode: PayfastMode; siteUrl: string };
export type PayfastCheckout = { action: string; fields: Record<string, string> };

const HOSTS = {
  sandbox: "sandbox.payfast.co.za",
  live: "www.payfast.co.za",
} as const;

// PayFast's published ITN source ranges, checked in addition to signature and
// PayFast's server-to-server confirmation. Review if PayFast changes the list.
const ITN_RANGES: [string, number][] = [
  ["197.97.145.144", 28],
  ["41.74.179.192", 27],
  ["102.216.36.0", 28],
  ["102.216.36.128", 28],
  ["144.126.193.139", 32],
];

export function getPayfastConfig(): PayfastConfig | null {
  const merchantId = process.env.PAYFAST_MERCHANT_ID?.trim();
  const merchantKey = process.env.PAYFAST_MERCHANT_KEY?.trim();
  const passphrase = process.env.PAYFAST_PASSPHRASE?.trim();
  const mode = process.env.PAYFAST_MODE?.trim();
  const siteUrl = process.env.PAYFAST_SITE_URL?.trim();
  if (!merchantId || !/^\d{1,8}$/.test(merchantId) || !merchantKey || !passphrase || !siteUrl || (mode !== "sandbox" && mode !== "live")) return null;
  if (process.env.VERCEL_ENV === "production" && mode !== "live") return null;
  if (process.env.VERCEL_ENV === "preview" && mode !== "sandbox") return null;
  let site: URL;
  try { site = new URL(siteUrl); } catch { return null; }
  if (site.protocol !== "https:" || site.pathname !== "/" || site.search || site.hash) return null;
  if (mode === "sandbox" && site.hostname === "www.mymentor.digital") return null;
  if (mode === "live" && site.hostname !== "www.mymentor.digital") return null;
  return { merchantId, merchantKey, passphrase, mode, siteUrl: site.origin };
}

function phpUrlEncode(value: string) {
  return encodeURIComponent(value).replace(/[!'()*~]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`).replace(/%20/g, "+");
}

function parameterString(entries: [string, string][], skipEmpty: boolean) {
  return entries.filter(([key, value]) => key !== "signature" && (!skipEmpty || value !== ""))
    .map(([key, value]) => `${key}=${phpUrlEncode(value)}`).join("&");
}

function sign(value: string, passphrase: string) {
  return createHash("md5").update(`${value}&passphrase=${phpUrlEncode(passphrase)}`).digest("hex");
}

export function createPayfastCheckout(config: PayfastConfig, payment: {
  id: string; amount_cents: number; product_code: string; payment_reference: string;
}, email: string | null): PayfastCheckout {
  const site = new URL(config.siteUrl);
  const name = payment.product_code === "chapter_1" ? "Chapter 1" : payment.product_code === "full_course_upgrade" ? "Full course upgrade" : "Full course";
  const entries: [string, string][] = [
    ["merchant_id", config.merchantId],
    ["merchant_key", config.merchantKey],
    ["return_url", new URL("/payments?payfast=returned", site).toString()],
    ["cancel_url", new URL("/payments?payfast=cancelled", site).toString()],
    ["notify_url", new URL("/api/payments/payfast/notify", site).toString()],
    ["email_address", email?.trim() ?? ""],
    ["m_payment_id", payment.id],
    ["amount", (payment.amount_cents / 100).toFixed(2)],
    ["item_name", `My Mentor ${name}`],
    ["custom_str1", payment.payment_reference],
  ];
  const fields = Object.fromEntries(entries.filter(([, value]) => value !== ""));
  fields.signature = sign(parameterString(entries, true), config.passphrase);
  return { action: `https://${HOSTS[config.mode]}/eng/process`, fields };
}

export function parsePayfastItn(body: string) {
  if (body.length > 16_384) return null;
  const entries = [...new URLSearchParams(body).entries()];
  if (entries.length < 5 || entries.at(-1)?.[0] !== "signature") return null;
  if (new Set(entries.map(([key]) => key)).size !== entries.length) return null;
  const data = Object.fromEntries(entries);
  if (!/^[a-f0-9]{32}$/i.test(data.signature ?? "")) return null;
  return { data, paramString: parameterString(entries.slice(0, -1), false) };
}

export function validPayfastSignature(paramString: string, signature: string, passphrase: string) {
  if (!/^[a-f0-9]{32}$/i.test(signature)) return false;
  return timingSafeEqual(Buffer.from(sign(paramString, passphrase)), Buffer.from(signature.toLowerCase()));
}

export function parseZarCents(value: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
  const [rands, cents = ""] = value.split(".");
  const amount = Number(rands) * 100 + Number(cents.padEnd(2, "0"));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

function ipv4Number(value: string) {
  if (isIP(value) !== 4) return null;
  return value.split(".").reduce((number, octet) => (number * 256 + Number(octet)) >>> 0, 0);
}

export function isPayfastSourceIp(value: string | null) {
  if (!value || value.includes(",")) return false;
  const ip = ipv4Number(value.trim());
  if (ip === null) return false;
  return ITN_RANGES.some(([base, bits]) => {
    const network = ipv4Number(base)!;
    const mask = bits === 32 ? 0xffffffff : (0xffffffff << (32 - bits)) >>> 0;
    return (ip & mask) === (network & mask);
  });
}

export async function confirmPayfastItn(config: PayfastConfig, paramString: string) {
  const response = await fetch(`https://${HOSTS[config.mode]}/eng/query/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: paramString,
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  return response.ok && (await response.text()).trim() === "VALID";
}
