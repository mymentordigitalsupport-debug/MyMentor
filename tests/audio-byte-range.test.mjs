import { test } from "node:test";
import assert from "node:assert/strict";
import { parseByteRange } from "../src/lib/audio/byte-range.ts";

test("parses bounded, open-ended and suffix ranges", () => {
  assert.deepEqual(parseByteRange("bytes=2-5", 10), { start: 2, end: 5 });
  assert.deepEqual(parseByteRange("bytes=7-", 10), { start: 7, end: 9 });
  assert.deepEqual(parseByteRange("bytes=-3", 10), { start: 7, end: 9 });
  assert.deepEqual(parseByteRange("bytes=-30", 10), { start: 0, end: 9 });
  assert.deepEqual(parseByteRange("bytes=8-99", 10), { start: 8, end: 9 });
});

test("rejects invalid or unsatisfiable ranges", () => {
  for (const range of ["bytes=-", "bytes=-0", "bytes=10-", "bytes=5-3", "bytes=0-1,3-4", "items=0-1"]) {
    assert.equal(parseByteRange(range, 10), null, range);
  }
  assert.equal(parseByteRange("bytes=0-0", 0), null);
});
