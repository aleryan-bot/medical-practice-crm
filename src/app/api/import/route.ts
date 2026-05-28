import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { CATEGORIES, STATUSES } from "@/lib/constants";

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
  const { contacts: contactList } = body;

  if (!Array.isArray(contactList) || contactList.length === 0) {
    return NextResponse.json(
      { error: "An array of contacts is required." },
      { status: 400 },
    );
  }

  const results = {
    imported: 0,
    failed: 0,
    errors: [] as string[],
  };

  for (const contact of contactList) {
    const name = String(contact?.name || "").trim();
    if (!name) {
      results.failed++;
      results.errors.push(`Contact without a name: ${JSON.stringify(contact)}`);
      continue;
    }

    const category = CATEGORIES.includes(contact.category) ? contact.category : "vendor";
    const status = STATUSES.includes(contact.status) ? contact.status : "active";
    const tags = Array.isArray(contact.tags)
      ? contact.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
      : typeof contact.tags === "string"
        ? contact.tags.split(/[;,]/).map((t: string) => t.trim()).filter(Boolean)
        : [];

    try {
      await db.insert(contacts).values({
        name,
        organization: contact.organization || null,
        roleTitle: contact.roleTitle || null,
        category,
        email: contact.email || null,
        phone: contact.phone || null,
        status,
        website: contact.website || null,
        address: contact.address || null,
        tags,
        notes: contact.notes || null,
        ownerId: actor.id,
      });
      results.imported++;
    } catch (error) {
      results.failed++;
      results.errors.push(
        `Error importing ${name}: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  return NextResponse.json(results, {
    status: results.failed > 0 ? 207 : 201,
  });
}
