import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const project = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
assert.ok(["xlwopbfirypejwkknhhd.supabase.co", "sqybaxalddbrglnxvxpx.supabase.co"].includes(project), "Unexpected Supabase project");
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const expectedTitles = ["Uprooting Drug Abuse", "From Addicts to Leaders", "Protecting the Next Generation"];
const { data: bucket, error: bucketError } = await admin.storage.getBucket("resources");
if (bucketError) throw bucketError;
const { data: resources, error: resourceError } = await admin.from("resources")
  .select("title,category,file_url,is_published").eq("is_published", true);
if (resourceError) throw resourceError;

const results = [];
for (const expected of expectedTitles) {
  const matches = (resources ?? []).filter((resource) => resource.title?.toLowerCase().includes(expected.toLowerCase()));
  const resource = matches.find((item) => item.file_url?.trim());
  if (!resource) { results.push({ title: expected, publishedFile: false }); continue; }
  const path = resource.file_url.trim();
  if (/^https?:\/\//i.test(path)) {
    results.push({ title: expected, publishedFile: true, privateStorage: false });
    continue;
  }
  const slash = path.lastIndexOf("/");
  const directory = slash < 0 ? "" : path.slice(0, slash);
  const basename = path.slice(slash + 1);
  const { data: files, error: fileError } = await admin.storage.from("resources").list(directory, { limit: 100, search: basename });
  if (fileError) throw fileError;
  const found = (files ?? []).some((file) => file.name === basename && Boolean(file.id));
  let signedDownloadWorks = false;
  if (found) {
    const { data: signed, error: signError } = await admin.storage.from("resources").createSignedUrl(path, 60, { download: true });
    if (signError) throw signError;
    const response = await fetch(signed.signedUrl, { method: "HEAD", signal: AbortSignal.timeout(8_000) });
    signedDownloadWorks = response.ok && /attachment/i.test(response.headers.get("content-disposition") ?? "");
  }
  results.push({ title: expected, publishedFile: true, privateStorage: found, extension: basename.split(".").at(-1)?.toLowerCase() ?? "", signedDownloadWorks });
}
const qaPath = new URL("../tests/.mobile-qa-credentials.json", import.meta.url);
let qaHasFullAccess = null;
if (project.startsWith("sqy") && existsSync(qaPath)) {
  const qa = JSON.parse(readFileSync(qaPath, "utf8"));
  const userId = qa.member?.userId;
  if (userId) {
    const { data, error } = await admin.from("course_entitlements").select("id")
      .eq("user_id", userId).eq("access_level", "full_course").eq("active", true).limit(1);
    if (error) throw error;
    qaHasFullAccess = Boolean(data?.length);
  }
}
console.log(JSON.stringify({ project: project.startsWith("sqy") ? "production" : "test", bucketPrivate: !bucket.public, fileSizeLimit: bucket.file_size_limit, allowedMimeTypes: bucket.allowed_mime_types, books: results, qaHasFullAccess }, null, 2));
