import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { isInviteValid } from "@/lib/invite";
import { hashPassword } from "@/lib/password";

export async function POST(request: NextRequest) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const token = String(body.token || "");
  const name = String(body.name || "").trim();
  const password = String(body.password || "");
  if (!token || !name || password.length < 8) {
    return NextResponse.json({ error: "Name and an 8+ character password are required." }, { status: 400 });
  }
  const [user] = await db.select().from(users).where(eq(users.inviteToken, token));
  if (!user || !isInviteValid(token, user.inviteToken, user.inviteExpiresAt)) {
    return NextResponse.json({ error: "This invite link is invalid or has expired." }, { status: 400 });
  }
  const passwordHash = await hashPassword(password);
  await db.update(users)
    .set({ name, passwordHash, status: "active", inviteToken: null, inviteExpiresAt: null })
    .where(and(eq(users.id, user.id), eq(users.inviteToken, token)));
  return NextResponse.json({ ok: true });
}
