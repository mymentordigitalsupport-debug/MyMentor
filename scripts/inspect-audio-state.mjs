import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error("Supabase credentials are missing.");

const projectRef = new URL(url).hostname.split(".")[0];
if (!["sqybaxalddbrglnxvxpx", "xlwopbfirypejwkknhhd"].includes(projectRef)) {
  throw new Error("Unexpected Supabase project.");
}

const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const queries = [
  ["media", db.from("mentor_media").select("id", { head: true, count: "exact" })],
  ["tracks", db.from("audio_tracks").select("id", { head: true, count: "exact" })],
  ["blocks", db.from("lesson_content_blocks").select("id", { head: true, count: "exact" }).eq("block_type", "audio")],
];
for (const [label, query] of queries) {
  const { count, error } = await query;
  if (error) throw new Error(`${label}: ${error.message}`);
  console.log(`${label}: ${count}`);
}

const [mediaResult, tracksResult, blocksResult] = await Promise.all([
  db.from("mentor_media").select("title,media_url,media_type").eq("media_type", "audio").range(0, 999),
  db.from("audio_tracks").select("title,url").range(0, 999),
  db.from("lesson_content_blocks").select("content").eq("block_type", "audio").range(0, 999),
]);
for (const result of [mediaResult, tracksResult, blocksResult]) {
  if (result.error) throw result.error;
}
const mediaPaths = new Set(mediaResult.data.map((row) => row.media_url));
const trackPaths = new Set(tracksResult.data.map((row) => row.url));
const attachedPaths = new Set(blocksResult.data.map((row) => row.content?.storage_path).filter(Boolean));
console.log(`media without tracks: ${[...mediaPaths].filter((path) => !trackPaths.has(path)).length}`);
console.log(`tracks without media: ${[...trackPaths].filter((path) => !mediaPaths.has(path)).length}`);
console.log(`media without lesson blocks: ${[...mediaPaths].filter((path) => !attachedPaths.has(path)).length}`);
console.log(`lesson blocks without media: ${[...attachedPaths].filter((path) => !mediaPaths.has(path)).length}`);
for (const row of mediaResult.data.filter((item) => !attachedPaths.has(item.media_url))) {
  console.log(`unattached title: ${row.title}`);
}
