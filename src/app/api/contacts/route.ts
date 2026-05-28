import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, or, SQL } from "drizzle-orm";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { CATEGORIES, STATUSES } from "@/lib/constants";

export async function GET(request: NextRequest) {
  try {
    await requireUser();
  } catch (res) {
    return res as Response;
  }
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search");
  const category = searchParams.get("category");
  const status = searchParams.get("status");

  const filters: SQL[] = [];
  if (search) {
    filters.push(
      or(
        ilike(contacts.name, `%${search}%`),
        ilike(contacts.email, `%${search}%`),
        ilike(contacts.organization, `%${search}%`),
      )!,
    );
  }
  if (category && CATEGORIES.includes(category as never)) {
    filters.push(eq(contacts.category, category));
  }
  if (status && STATUSES.includes(status as never)) {
    filters.push(eq(contacts.status, status));
  }

  const results = await db
    .select()
    .from(contacts)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(contacts.createdAt));

  return NextResponse.json(results);
}

export async function POST(request: NextRequest) {
  let actor;
  try {
    actor = await requireUser();
  } catch (res) {
    return res as Response;
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const name = String(body.name || "").trim();
  if (!name) {
    return NextResponse.json({ error: "Name is required." }, { status: 400 });
  }
  const category = CATEGORIES.includes(body.category) ? body.category : "vendor";
  const status = STATUSES.includes(body.status) ? body.status : "active";
  const tags = Array.isArray(body.tags)
    ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
    : [];

  const [created] = await db
    .insert(contacts)
    .values({
      name,
      organization: body.organization || null,
      roleTitle: body.roleTitle || null,
      category,
      email: body.email || null,
      phone: body.phone || null,
      status,
      website: body.website || null,
      address: body.address || null,
      tags,
      notes: body.notes || null,
      ownerId: actor.id,
    })
    .returning();

  return NextResponse.json(created, { status: 201 });
}
