import { randomBytes } from "crypto";

const INVITE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export function generateInvite(): { token: string; expiresAt: Date } {
  const token = randomBytes(32).toString("hex"); // 64 hex chars
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
  return { token, expiresAt };
}

export function isInviteValid(
  provided: string,
  stored: string | null,
  expiresAt: Date | null,
): boolean {
  if (!stored || !expiresAt) return false;
  if (provided !== stored) return false;
  return expiresAt.getTime() > Date.now();
}
