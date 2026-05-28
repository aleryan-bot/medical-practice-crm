import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { activities, contacts } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { ACTIVITY_TYPES } from "@/lib/constants";

export async function GET(request: NextRequest) {
  try {
    await requireUser();
  } catch (res) {
    return res as Response;
  }
  const { searchParams } = new URL(request.url);
  const contactId = searchParams.get("contactId");

  const base = db
    .select({
      id: activities.id,
      type: activities.type,
      description: activities.description,
      contactId: activities.contactId,
      ownerId: activities.ownerId,
      scheduledAt: activities.scheduledAt,
      completedAt: activities.completedAt,
      createdAt: activities.createdAt,
      contactName: contacts.name,
    })
    .from(activities)
    .leftJoin(contacts, eq(activities.contactId, contacts.id));

  const results = contactId
    ? await base.where(eq(activities.contactId, contactId)).orderBy(desc(activities.createdAt))
    : await base.orderBy(desc(activities.createdAt));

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
  const type = String(body.type || "");
  const description = String(body.description || "").trim();
  const contactId = String(body.contactId || "");

  if (!ACTIVITY_TYPES.includes(type as never) || !description || !contactId) {
    return NextResponse.json({ error: "Type, description, and contact are required." }, { status: 400 });
  }

  const [contact] = await db.select({ id: contacts.id }).from(contacts).where(eq(contacts.id, contactId));
  if (!contact) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }

  const [created] = await db
    .insert(activities)
    .values({
      type,
      description,
      contactId,
      ownerId: actor.id,
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
      completedAt: null,
    })
    .returning();

  return NextResponse.json(created, { status: 201 });
}
