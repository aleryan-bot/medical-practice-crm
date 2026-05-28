import { auth } from "@/auth";
import type { Actor } from "@/lib/permissions";

export async function getActor(): Promise<Actor | null> {
  const session = await auth();
  if (!session?.user?.id || !session.user.role || session.user.status !== "active") {
    return null;
  }
  return { id: session.user.id, role: session.user.role };
}

export async function requireUser(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw new Response("Unauthorized", { status: 401 });
  return actor;
}

export async function requireAdmin(): Promise<Actor> {
  const actor = await requireUser();
  if (actor.role !== "admin") throw new Response("Forbidden", { status: 403 });
  return actor;
}
