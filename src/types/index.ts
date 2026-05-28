export type Role = "admin" | "staff";
export type UserStatus = "invited" | "active";
export type ContactCategory = "media" | "vendor" | "insurance" | "community" | "government";
export type ContactStatus = "active" | "inactive" | "prospective";
export type ActivityType = "call" | "email" | "meeting" | "note" | "task";

export interface User {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  status: UserStatus;
  createdAt: Date;
}

export interface Contact {
  id: string;
  name: string;
  organization: string | null;
  roleTitle: string | null;
  category: ContactCategory;
  email: string | null;
  phone: string | null;
  status: ContactStatus;
  website: string | null;
  address: string | null;
  tags: string[];
  notes: string | null;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Activity {
  id: string;
  type: ActivityType;
  description: string;
  contactId: string;
  ownerId: string;
  scheduledAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}

export interface ContactWithActivities extends Contact {
  activities?: Activity[];
  ownerName?: string | null;
}

export interface DashboardStats {
  totalContacts: number;
  activeContacts: number;
  prospectiveContacts: number;
  openTasks: number;
  byCategory: Record<ContactCategory, number>;
  recentActivityCount: number;
}
