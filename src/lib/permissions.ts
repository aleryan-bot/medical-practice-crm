import type { Role } from "@/types";

export interface Actor {
  id: string;
  role: Role;
}

export function isAdmin(actor: Actor): boolean {
  return actor.role === "admin";
}

export function canEditRecord(actor: Actor, ownerId: string): boolean {
  return actor.role === "admin" || actor.id === ownerId;
}
