import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { generateInvite } from "@/lib/invite";

export async function GET() {
  try {
    await requireAdmin();
  } catch (res) {
    return res as Response;
  }
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      status: users.status,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));
  return NextResponse.json(rows);
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch (res) {
    return res as Response;
  }
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const email = String(body.email || "").toLowerCase().trim();
  const name = String(body.name || "").trim();
  const role = body.role === "admin" ? "admin" : "staff";
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "A valid email is required." }, { status: 400 });
  }

  const [existing] = await db.select().from(users).where(eq(users.email, email));
  const { token, expiresAt } = generateInvite();

  if (existing) {
    if (existing.status === "active") {
      return NextResponse.json({ error: "A user with that email already exists." }, { status: 409 });
    }
    await db.update(users)
      .set({ name: name || existing.name, role, inviteToken: token, inviteExpiresAt: expiresAt })
      .where(eq(users.id, existing.id));
  } else {
    await db.insert(users).values({
      email,
      name: name || email,
      role,
      status: "invited",
      inviteToken: token,
      inviteExpiresAt: expiresAt,
    });
  }

  const origin = request.nextUrl.origin;
  const inviteUrl = `${origin}/invite/accept?token=${token}`;
  return NextResponse.json({ ok: true, inviteUrl });
}
