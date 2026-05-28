import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { activities } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { canEditRecord } from "@/lib/permissions";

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

  const [existing] = await db.select().from(activities).where(eq(activities.id, id));
  if (!existing) {
    return NextResponse.json({ error: "Activity not found." }, { status: 404 });
  }
  if (!canEditRecord(actor, existing.ownerId)) {
    return NextResponse.json({ error: "You can only edit your own activities." }, { status: 403 });
  }

  const updateData: Record<string, unknown> = {};
  if (body.completedAt !== undefined) {
    if (body.completedAt === true) {
      updateData.completedAt = new Date();
    } else if (body.completedAt === false || body.completedAt === null) {
      updateData.completedAt = null;
    } else if (typeof body.completedAt === "string") {
      const parsed = new Date(body.completedAt);
      if (isNaN(parsed.getTime())) {
        return NextResponse.json({ error: "completedAt must be a valid date." }, { status: 400 });
      }
      updateData.completedAt = parsed;
    }
  }
  if (body.description !== undefined) {
    const desc = String(body.description).trim();
    if (!desc) {
      return NextResponse.json({ error: "Description cannot be empty." }, { status: 400 });
    }
    updateData.description = desc;
  }
  if (body.scheduledAt !== undefined) {
    if (body.scheduledAt === null) {
      updateData.scheduledAt = null;
    } else if (typeof body.scheduledAt === "string") {
      const parsed = new Date(body.scheduledAt);
      if (isNaN(parsed.getTime())) {
        return NextResponse.json({ error: "scheduledAt must be a valid date." }, { status: 400 });
      }
      updateData.scheduledAt = parsed;
    }
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: "No fields to update." }, { status: 400 });
  }

  const [updated] = await db.update(activities).set(updateData).where(eq(activities.id, id)).returning();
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

  const [existing] = await db.select().from(activities).where(eq(activities.id, id));
  if (!existing) {
    return NextResponse.json({ error: "Activity not found." }, { status: 404 });
  }
  if (!canEditRecord(actor, existing.ownerId)) {
    return NextResponse.json({ error: "You can only delete your own activities." }, { status: 403 });
  }

  await db.delete(activities).where(eq(activities.id, id));
  return NextResponse.json({ ok: true });
}
