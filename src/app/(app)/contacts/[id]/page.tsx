import { db } from "@/db";
import { contacts, activities, users } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ContactDetailClient } from "@/components/contacts/ContactDetail";

export const dynamic = "force-dynamic";

export default async function ContactDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [contact] = await db.select().from(contacts).where(eq(contacts.id, id));
  if (!contact) notFound();

  const [owner] = await db.select({ name: users.name }).from(users).where(eq(users.id, contact.ownerId));

  const contactActivities = await db
    .select()
    .from(activities)
    .where(eq(activities.contactId, id))
    .orderBy(asc(activities.createdAt));

  return (
    <ContactDetailClient
      contact={{ ...contact, ownerName: owner?.name ?? null } as Parameters<typeof ContactDetailClient>[0]["contact"]}
      activities={contactActivities as Parameters<typeof ContactDetailClient>[0]["activities"]}
    />
  );
}
