import { test } from "node:test";
import assert from "node:assert/strict";
import { validImageSignature } from "../src/lib/image-signature.ts";

const bytes = (...values) => Uint8Array.from(values);
const ascii = (value) => [...new TextEncoder().encode(value)];

test("recognizes supported signatures with matching extensions and MIME types", () => {
  assert.equal(validImageSignature("proof.JPEG", "image/jpeg", bytes(0xff, 0xd8, 0xff)), true);
  assert.equal(validImageSignature("proof.png", "image/png", bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), true);
  assert.equal(validImageSignature("cover.webp", "image/webp", bytes(...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP"))), true);
  assert.equal(validImageSignature("cover.avif", "image/avif", bytes(0, 0, 0, 20, ...ascii("ftyp"), ...ascii("mif1"), 0, 0, 0, 0, ...ascii("avif"))), true);
});

test("rejects spoofed, truncated and mismatched images", () => {
  assert.equal(validImageSignature("proof.png", "image/png", bytes(0xff, 0xd8, 0xff)), false);
  assert.equal(validImageSignature("proof.jpg", "image/png", bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), false);
  assert.equal(validImageSignature("cover.webp", "image/webp", bytes(...ascii("RIFF"))), false);
  assert.equal(validImageSignature("cover.avif", "image/avif", bytes(0, 0, 0, 100, ...ascii("ftypavif"), 0, 0, 0, 0)), false);
});
