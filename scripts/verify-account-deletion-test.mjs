import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(new URL(url).hostname, "xlwopbfirypejwkknhhd.supabase.co", "Use only the approved test project");

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const id = randomUUID();
const email = `delete-qa-${id}@example.com`;
const password = randomBytes(32).toString("base64url");

async function required(result, label) {
  if (result.error) throw new Error(`${label}: ${result.error.message}`);
  return result.data;
}

const account = await required(await admin.auth.admin.createUser({ email, password, email_confirm: true }), "create user");
const userId = account.user.id;
const member = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
await required(await member.auth.signInWithPassword({ email, password }), "sign in");

const version = await required(await admin.from("course_versions").select("id").eq("guidance_path", "christian").eq("status", "published").limit(1).single(), "course version");
await required(await admin.from("journal_entries").insert({ user_id: userId, body: "Private journal" }), "journal");
await required(await admin.from("mood_checkins").insert({ user_id: userId, mood: "private", note: "Private mood note" }), "mood");
await required(await admin.from("saved_insights").insert({ user_id: userId, text: "Private insight" }), "insight");
await required(await admin.from("user_course_progress").insert({ user_id: userId, course_version_id: version.id }), "course progress");
await required(await admin.from("chatbot_conversation").insert({ user_id: userId, message_role: "user", content: "Private chat" }), "chat history");
const paymentReference = `TEST-${id}`;
const payment = await required(await admin.from("payment_requests").insert({
  user_id: userId,
  product_code: "full_course",
  course_version_id: version.id,
  amount_cents: 7900,
  payment_reference: paymentReference,
  status: "pending",
  user_note: "Remove this private note",
  admin_note: "Remove this admin note",
}).select("id").single(), "payment request");

const proofPath = `${userId}/${id}.png`;
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==", "base64");
await required(await admin.storage.from("payment_proofs").upload(proofPath, png, { contentType: "image/png" }), "proof upload");
await required(await admin.from("payment_proofs").insert({
  payment_request_id: payment.id,
  user_id: userId,
  storage_path: proofPath,
  original_filename: "private-name.png",
  mime_type: "image/png",
  file_size: png.length,
}), "proof record");
await required(await admin.from("payment_audit_log").insert({ payment_request_id: payment.id, action: "test", note: "Private audit note" }), "audit event");

const topic = await required(await admin.from("threads_topics").select("id").eq("slug", "community").single(), "thread topic");
const post = await required(await member.from("threads_entries").insert({
  author_id: userId,
  topic_id: topic.id,
  body: "Private post to erase",
  rules_accepted: true,
}).select("id").single(), "member post");

const otherEmail = `reply-qa-${randomUUID()}@example.com`;
const otherPassword = randomBytes(32).toString("base64url");
const otherAccount = await required(await admin.auth.admin.createUser({ email: otherEmail, password: otherPassword, email_confirm: true }), "reply author");
const otherId = otherAccount.user.id;
const other = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
await required(await other.auth.signInWithPassword({ email: otherEmail, password: otherPassword }), "reply sign in");
const reply = await required(await other.from("threads_entries").insert({
  author_id: otherId,
  topic_id: topic.id,
  post_id: post.id,
  parent_id: post.id,
  body: "Other member reply must survive",
  rules_accepted: true,
}).select("id").single(), "other member reply");

const guest = await required(await admin.from("threads_commenters").insert({
  name: "Private guest name",
  email,
  normalized_email: email.toLowerCase(),
  session_token_hash: randomBytes(32).toString("hex"),
}).select("id").single(), "guest identity");
const guestReply = await required(await admin.from("threads_entries").insert({
  author_id: null,
  commenter_id: guest.id,
  topic_id: topic.id,
  post_id: post.id,
  parent_id: post.id,
  body: "Private guest reply",
  rules_accepted: true,
}).select("id").single(), "guest reply");
await required(await admin.from("threads_commenter_verifications").insert({
  normalized_email: email.toLowerCase(),
  name: "Private guest name",
  code_hash: "test-hash",
  expires_at: new Date(Date.now() + 60_000).toISOString(),
}), "guest verification");
await required(await admin.from("threads_comment_bans").insert({
  normalized_email: email.toLowerCase(),
  reason: "Private moderation note",
}), "guest ban");

const article = await required(await admin.from("article_articles").insert({
  author_id: userId,
  title: "Delete account test article",
  slug: `delete-test-${id}`,
  content_markdown: "Private article content",
  status: "published",
}).select("id").single(), "author article");
await required(await admin.from("transactional_email_events").insert({
  event_key: `delete-test-${id}`,
  event_type: "test",
  template_name: "test",
  recipient_email: email,
  payload: { private: "erase" },
}), "email event");
const adminEventKey = `admin-delete-test-${id}`;
await required(await admin.from("transactional_email_events").insert({
  event_key: adminEventKey,
  event_type: "test",
  template_name: "test",
  recipient_email: otherEmail,
  payload: { member_email: email },
}), "admin email event");

const unsafeDelete = await admin.auth.admin.deleteUser(userId);
assert.ok(unsafeDelete.error, "Direct Auth deletion must reject linked payment and thread data");

await required(await admin.rpc("prepare_account_deletion", { p_user_id: userId, p_email: email }), "prepare deletion");
await required(await admin.rpc("prepare_account_deletion", { p_user_id: userId, p_email: email }), "retry preparation");
await required(await admin.auth.admin.deleteUser(userId), "delete login");

const retainedPayment = await required(await admin.from("payment_requests").select("user_id,user_note,admin_note,amount_cents").eq("id", payment.id).single(), "retained payment");
assert.equal(retainedPayment.user_id, null);
assert.equal(retainedPayment.user_note, null);
assert.equal(retainedPayment.admin_note, null);
assert.equal(retainedPayment.amount_cents, 7900);
const retainedProof = await required(await admin.from("payment_proofs").select("user_id,original_filename,storage_path").eq("payment_request_id", payment.id).single(), "retained proof");
assert.equal(retainedProof.user_id, null);
assert.equal(retainedProof.original_filename, "retained-payment-proof");
assert.equal(retainedProof.storage_path, proofPath);
const proofObject = await required(await admin.storage.from("payment_proofs").list(userId), "retained proof file");
assert.ok(proofObject.some((file) => file.name === `${id}.png`));

const tombstone = await required(await admin.from("threads_entries").select("author_id,body,author_name").eq("id", post.id).single(), "thread tombstone");
assert.equal(tombstone.author_id, null);
assert.equal(tombstone.body, "[Deleted account]");
const survivingReply = await required(await admin.from("threads_entries").select("author_id,body").eq("id", reply.id).single(), "surviving reply");
assert.equal(survivingReply.author_id, otherId);
assert.equal(survivingReply.body, "Other member reply must survive");
const guestTombstone = await required(await admin.from("threads_entries").select("commenter_id,body").eq("id", guestReply.id).single(), "guest tombstone");
assert.equal(guestTombstone.commenter_id, null);
assert.equal(guestTombstone.body, "[Deleted account]");

for (const [table, column, value] of [
  ["profiles", "user_id", userId],
  ["journal_entries", "user_id", userId],
  ["mood_checkins", "user_id", userId],
  ["saved_insights", "user_id", userId],
  ["user_course_progress", "user_id", userId],
  ["chatbot_conversation", "user_id", userId],
  ["article_articles", "id", article.id],
  ["threads_commenters", "id", guest.id],
  ["threads_commenter_verifications", "normalized_email", email.toLowerCase()],
  ["threads_comment_bans", "normalized_email", email.toLowerCase()],
  ["transactional_email_events", "recipient_email", email],
  ["transactional_email_events", "event_key", adminEventKey],
]) {
  const rows = await required(await admin.from(table).select("*").eq(column, value), `delete ${table}`);
  assert.equal(rows.length, 0, `${table} must not retain the user record`);
}

console.log("Test-project account deletion preserved payment records and other members' replies.");
