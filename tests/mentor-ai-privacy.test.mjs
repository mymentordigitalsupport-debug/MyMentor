import { test } from "node:test";
import assert from "node:assert/strict";
import { generateMentorReply, MentorInferenceError } from "../src/lib/mentor-ai.ts";

test("sends prompts in a POST body to Groq", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "test-key";
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
      assert.equal(options.method, "POST");
      assert.equal(new URL(url).search, "");
      assert.match(JSON.parse(options.body).messages[1].content, /private test prompt/);
      return Response.json({ choices: [{ message: { content: "Test response" } }] });
    };
    assert.equal(await generateMentorReply([{ role: "user", content: "private test prompt" }], "", ""), "Test response");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalKey;
  }
});

test("reports provider errors without falling back to a URL prompt", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.GROQ_API_KEY;
  process.env.GROQ_API_KEY = "test-key";
  let calls = 0;
  try {
    globalThis.fetch = async () => { calls += 1; return new Response(null, { status: 429 }); };
    await assert.rejects(generateMentorReply([{ role: "user", content: "test" }], "", ""), (error) => error instanceof MentorInferenceError && error.status === 429);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = originalKey;
  }
});

test("does not contact a provider when the Groq key is missing", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.GROQ_API_KEY;
  delete process.env.GROQ_API_KEY;
  let calls = 0;
  try {
    globalThis.fetch = async () => { calls += 1; throw new Error("unexpected request"); };
    await assert.rejects(generateMentorReply([{ role: "user", content: "test" }], "", ""), /not configured/);
    assert.equal(calls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey !== undefined) process.env.GROQ_API_KEY = originalKey;
  }
});
