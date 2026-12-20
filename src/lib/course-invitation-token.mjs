import { createHash, randomBytes } from "node:crypto";

export function createCourseInvitationToken() {
  return randomBytes(32).toString("hex");
}

export function hashCourseInvitationToken(token) {
  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token)
    ? createHash("sha256").update(token).digest("hex")
    : null;
}
