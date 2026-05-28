import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getActor } from "@/lib/session";
import { InviteUserForm } from "@/components/users/InviteUserForm";
import { UsersTable } from "@/components/users/UsersTable";

export default async function UsersPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (actor.role !== "admin") redirect("/");

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      status: users.status,
    })
    .from(users)
    .orderBy(desc(users.createdAt));

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Team</h1>
        <p className="text-sm text-muted-foreground">Invite and manage who can access the CRM.</p>
      </div>
      <InviteUserForm />
      <UsersTable users={rows} currentUserId={actor.id} />
    </div>
  );
}
