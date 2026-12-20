import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { createCourseInvitationToken, hashCourseInvitationToken } from "../src/lib/course-invitation-token.mjs";

const COURSE_TITLE = "Uprooting Drug Abuse";
const LINK_PATH = "/register/invitation";
const BATCH_COUNT = 16;
const OUTPUT_DIR = join("private-documents", "invitations");
class InvitationCommandError extends Error {}

function httpsUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash && url.pathname === "/") return url;
  } catch {
    // Configuration errors are reported without printing input values.
  }
  return null;
}

function loadConfiguration() {
  let envError = false;
  nextEnv.loadEnvConfig(process.cwd(), false, { info() {}, error() { envError = true; } });
  if (envError) throw new InvitationCommandError("Could not load environment settings.");
  const siteUrl = httpsUrl(process.env.NEXT_PUBLIC_SITE_URL);
  const supabaseUrl = httpsUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!siteUrl || !supabaseUrl || !serviceKey || serviceKey === "your_supabase_service_role_key") {
    throw new InvitationCommandError("Configure HTTPS NEXT_PUBLIC_SITE_URL and NEXT_PUBLIC_SUPABASE_URL, and set SUPABASE_SERVICE_ROLE_KEY in the local server environment.");
  }
  const admin = createClient(supabaseUrl.origin, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return { siteUrl, admin };
}

async function generate(args) {
  const { values } = parseArgs({ args, options: {
    course: { type: "string" }, count: { type: "string" }, "expires-days": { type: "string", default: "30" },
  } });
  const days = Number(values["expires-days"]);
  if (values.course !== COURSE_TITLE || values.count !== String(BATCH_COUNT) || !/^[1-9][0-9]*$/.test(values["expires-days"]) || days > 365) {
    throw new InvitationCommandError('Use --course "Uprooting Drug Abuse" --count 16 with optional --expires-days from 1 to 365.');
  }

  const { siteUrl, admin } = loadConfiguration();
  const { data: courseId, error: courseError } = await admin.rpc("course_invitation_target");
  if (courseError || !courseId) throw new InvitationCommandError("Cannot resolve the published Uprooting Drug Abuse course and both guidance versions. Check the migration and server configuration.");

  const tokens = new Set();
  while (tokens.size < BATCH_COUNT) tokens.add(createCourseInvitationToken());
  const links = [...tokens].map((token) => new URL(`${LINK_PATH}#${token}`, siteUrl).href);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + days * 86_400_000).toISOString();
  const output = join(OUTPUT_DIR, `uprooting-drug-abuse-${now.toISOString().replace(/[:.]/g, "-")}.txt`);
  await mkdir(OUTPUT_DIR, { recursive: true, mode: 0o700 });
  await writeFile(output, `${links.join("\r\n")}\r\n`, { flag: "wx", mode: 0o600 });

  const { data, error } = await admin.rpc("create_course_invitations", {
    p_token_hashes: [...tokens].map(hashCourseInvitationToken),
    p_expires_at: expiresAt,
  });
  if (error || data !== BATCH_COUNT) {
    throw new InvitationCommandError(`Could not verify creation of the batch. The private file ${output} was retained for revocation. Do not distribute it.`);
  }

  process.stdout.write(`${links.join("\n")}\n`);
  process.stderr.write(`Saved to ${output}. Expires ${expiresAt}.\n`);
}

async function revoke(args) {
  const { values } = parseArgs({ args, options: { file: { type: "string" }, line: { type: "string" } } });
  if (!values.file || (values.line && !/^[1-9][0-9]*$/.test(values.line))) {
    throw new InvitationCommandError("Use --file with the generated text file and optional --line with a 1-based link number.");
  }
  const { siteUrl, admin } = loadConfiguration();
  const lines = (await readFile(values.file, "utf8")).trim().split(/\r?\n/);
  const selected = values.line ? [lines[Number(values.line) - 1]] : lines;
  let hashes;
  try {
    hashes = selected.map((line) => {
      const link = new URL(line);
      if (link.origin !== siteUrl.origin || link.pathname !== LINK_PATH || link.search || link.username || link.password) return null;
      return hashCourseInvitationToken(link.hash.slice(1));
    });
  } catch {
    throw new InvitationCommandError("File contains an invalid invitation URL or line number.");
  }
  if (hashes.some((hash) => !hash)) throw new InvitationCommandError("File contains an invalid invitation URL or line number.");
  const { data, error } = await admin.rpc("revoke_course_invitations", { p_token_hashes: hashes });
  if (error || typeof data !== "number") throw new InvitationCommandError("Could not revoke invitations. Check the migration and server configuration.");
  process.stdout.write(`Revoked ${data} unused invitation(s).\n`);
}

const [action, ...args] = process.argv.slice(2);
try {
  if (action === "generate") await generate(args);
  else if (action === "revoke") await revoke(args);
  else throw new InvitationCommandError("Choose generate or revoke.");
} catch (error) {
  const message = error instanceof InvitationCommandError ? error.message : "Invitation command failed. Check its arguments, configuration, and access to the local output file.";
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
