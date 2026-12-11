import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const TEST_REF = "xlwopbfirypejwkknhhd";
const PROD_REF = "sqybaxalddbrglnxvxpx";
const titles = ["Uprooting Drug Abuse", "From Addicts to Leaders", "Protecting the Next Generation"];

function envFile(path) {
  return Object.fromEntries(readFileSync(path, "utf8").split(/\r?\n/)
    .filter((line) => /^[A-Z][A-Z0-9_]*=/.test(line))
    .map((line) => {
      const separator = line.indexOf("=");
      return [line.slice(0, separator), line.slice(separator + 1).trim().replace(/^(['"])(.*)\1$/, "$2")];
    }));
}

const test = process.env;
const production = envFile(new URL("../.env.local", import.meta.url));
assert.equal(new URL(test.NEXT_PUBLIC_SUPABASE_URL).hostname, `${TEST_REF}.supabase.co`, "Test project required");
assert.equal(new URL(production.NEXT_PUBLIC_SUPABASE_URL).hostname, `${PROD_REF}.supabase.co`, "Expected production source required");
assert.ok(test.SUPABASE_SERVICE_ROLE_KEY && production.SUPABASE_SERVICE_ROLE_KEY, "Service keys required");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const source = createClient(production.NEXT_PUBLIC_SUPABASE_URL, production.SUPABASE_SERVICE_ROLE_KEY, options);
const target = createClient(test.NEXT_PUBLIC_SUPABASE_URL, test.SUPABASE_SERVICE_ROLE_KEY, options);
const { data: bucket, error: bucketError } = await target.storage.getBucket("resources");
if (bucketError) throw bucketError;
assert.equal(bucket.public, false, "Target resources bucket must remain private");

for (const title of titles) {
  const { data: sourceRows, error: sourceError } = await source.from("resources")
    .select("title,category,description,file_url,is_published,sort_order,status")
    .eq("title", title).eq("is_published", true);
  if (sourceError) throw sourceError;
  assert.equal(sourceRows?.length, 1, `Expected one published ${title} source record`);
  const record = sourceRows[0];
  assert.ok(record.file_url && !/^https?:\/\//i.test(record.file_url) && record.file_url.toLowerCase().endsWith(".pdf"),
    `${title} must use a private PDF path`);

  const path = record.file_url;
  const lastSlash = path.lastIndexOf("/");
  const directory = lastSlash < 0 ? "" : path.slice(0, lastSlash);
  const filename = path.slice(lastSlash + 1);
  const { data: existingFiles, error: listError } = await target.storage.from("resources")
    .list(directory, { limit: 100, search: filename });
  if (listError) throw listError;
  const fileExists = (existingFiles ?? []).some((file) => file.name === filename && Boolean(file.id));
  if (!fileExists) {
    const { data: blob, error: downloadError } = await source.storage.from("resources").download(path);
    if (downloadError || !blob) throw downloadError ?? new Error(`${title} download failed`);
    const bytes = Buffer.from(await blob.arrayBuffer());
    assert.ok(bytes.subarray(0, 5).toString() === "%PDF-", `${title} is not a PDF`);
    const { error: uploadError } = await target.storage.from("resources")
      .upload(path, bytes, { contentType: "application/pdf", upsert: false });
    if (uploadError) throw uploadError;
  }

  const { data: targetRows, error: targetError } = await target.from("resources")
    .select("id,file_url").eq("title", title);
  if (targetError) throw targetError;
  assert.ok((targetRows ?? []).length <= 1, `${title} has duplicate target records`);
  if (!targetRows?.length) {
    const { error: insertError } = await target.from("resources").insert(record);
    if (insertError) throw insertError;
  } else {
    assert.equal(targetRows[0].file_url, path, `${title} target record points to a different file`);
  }
  console.log(`Ready in test resources: ${title}`);
}
