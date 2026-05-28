import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contacts, activities, users } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { canEditRecord } from "@/lib/permissions";
import { CATEGORIES, STATUSES } from "@/lib/constants";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
  } catch (res) {
    return res as Response;
  }
  const { id } = await params;

  const [contact] = await db.select().from(contacts).where(eq(contacts.id, id));
  if (!contact) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }

  const [owner] = await db.select({ name: users.name }).from(users).where(eq(users.id, contact.ownerId));
  const contactActivities = await db
    .select()
    .from(activities)
    .where(eq(activities.contactId, id))
    .orderBy(asc(activities.createdAt));

  return NextResponse.json({
    ...contact,
    ownerName: owner?.name ?? null,
    activities: contactActivities,
  });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let actor;
  try {
    actor = await requireUser();
  } catch (res) {
    return res as Response;
  }
  const { id } = await params;
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const [existing] = await db.select().from(contacts).where(eq(contacts.id, id));
  if (!existing) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }
  if (!canEditRecord(actor, existing.ownerId)) {
    return NextResponse.json({ error: "You can only edit contacts you own." }, { status: 403 });
  }

  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (body.name !== undefined) updateData.name = String(body.name).trim();
  if (body.organization !== undefined) updateData.organization = body.organization || null;
  if (body.roleTitle !== undefined) updateData.roleTitle = body.roleTitle || null;
  if (body.category !== undefined && CATEGORIES.includes(body.category)) updateData.category = body.category;
  if (body.email !== undefined) updateData.email = body.email || null;
  if (body.phone !== undefined) updateData.phone = body.phone || null;
  if (body.status !== undefined && STATUSES.includes(body.status)) updateData.status = body.status;
  if (body.website !== undefined) updateData.website = body.website || null;
  if (body.address !== undefined) updateData.address = body.address || null;
  if (body.notes !== undefined) updateData.notes = body.notes || null;
  if (body.tags !== undefined) {
    updateData.tags = Array.isArray(body.tags)
      ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
      : [];
  }

  const [updated] = await db.update(contacts).set(updateData).where(eq(contacts.id, id)).returning();
  return NextResponse.json(updated);
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let actor;
  try {
    actor = await requireUser();
  } catch (res) {
    return res as Response;
  }
  const { id } = await params;

  const [existing] = await db.select().from(contacts).where(eq(contacts.id, id));
  if (!existing) {
    return NextResponse.json({ error: "Contact not found." }, { status: 404 });
  }
  if (!canEditRecord(actor, existing.ownerId)) {
    return NextResponse.json({ error: "You can only delete contacts you own." }, { status: 403 });
  }

  await db.delete(contacts).where(eq(contacts.id, id));
  return NextResponse.json({ ok: true });
}
