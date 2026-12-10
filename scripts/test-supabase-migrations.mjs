import { spawnSync } from "node:child_process";

const mode = process.argv[2];
if (!["dry-run", "apply", "inspect", "reset"].includes(mode)) {
  console.error("Usage: node --env-file=.env.localtest scripts/test-supabase-migrations.mjs dry-run|apply|inspect|reset");
  process.exit(2);
}

const dbUrl = process.env.SUPABASE_DB_URL;
if (!dbUrl) throw new Error("SUPABASE_DB_URL is missing from the test environment file.");

const database = new URL(dbUrl);
const api = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
const testRef = "xlwopbfirypejwkknhhd";
if (
  !["postgresql:", "postgres:"].includes(database.protocol) ||
  api.hostname !== `${testRef}.supabase.co` ||
  !(database.hostname.includes(testRef) || database.username.includes(testRef)) ||
  !database.password ||
  database.password.includes("YOUR-DATABASE-PASSWORD")
) {
  throw new Error("Database URL does not identify the approved test project.");
}

const args = mode === "inspect"
  ? [
    "node_modules/supabase/dist/supabase.js",
    "db", "query", `--remote=${dbUrl}`, "--read-only",
    "--file=tests/sql/account-deletion-inventory.sql",
  ]
  : mode === "reset"
  ? [
    "node_modules/supabase/dist/supabase.js",
    "db", "reset", `--remote=${dbUrl}`, "--no-seed", "--yes",
  ]
  : [
    "node_modules/supabase/dist/supabase.js",
    "db", "push", `--remote=${dbUrl}`, "--skip-vault",
    mode === "dry-run" ? "--dry-run" : "--yes",
  ];
const result = spawnSync(process.execPath, args, {
  encoding: "utf8",
  env: process.env,
  maxBuffer: 8 * 1024 * 1024,
  timeout: 300_000,
});

const secrets = [dbUrl, database.password, decodeURIComponent(database.password)].filter(Boolean);
const redact = (value = "") => secrets.reduce((text, secret) => text.replaceAll(secret, "[redacted]"), value);
const summarize = (value = "") => value.split(/\r?\n/).map((line) => {
  if (!line.startsWith("{")) return line;
  try {
    const parsed = JSON.parse(line);
    if (parsed._tag === "Error") {
      return `${parsed.error?.code ?? "Error"}: ${parsed.error?.message?.split("\n").slice(0, 2).join(" ") ?? "Unknown error"}`;
    }
  } catch {
    // Preserve ordinary CLI output.
  }
  return line;
}).join("\n");
if (result.stdout) process.stdout.write(redact(summarize(result.stdout)));
if (result.stderr) process.stderr.write(redact(summarize(result.stderr)));
if (result.error) console.error(redact(result.error.message));
process.exit(result.status ?? 1);
