import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text("email").notNull().unique(),
  name: text("name"),
  role: text("role").notNull().default("staff"), // "admin" | "staff"
  passwordHash: text("password_hash"),
  status: text("status").notNull().default("invited"), // "invited" | "active"
  inviteToken: text("invite_token"),
  inviteExpiresAt: timestamp("invite_expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const contacts = pgTable("contacts", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  organization: text("organization"),
  roleTitle: text("role_title"),
  category: text("category").notNull().default("vendor"), // media|vendor|insurance|community|government
  email: text("email"),
  phone: text("phone"),
  status: text("status").notNull().default("active"), // active|inactive|prospective
  website: text("website"),
  address: text("address"),
  tags: text("tags").array().notNull().default([]),
  notes: text("notes"),
  ownerId: text("owner_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const activities = pgTable("activities", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").notNull(), // call|email|meeting|note|task
  description: text("description").notNull(),
  contactId: text("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  ownerId: text("owner_id").notNull().references(() => users.id),
  scheduledAt: timestamp("scheduled_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const crmSettings = pgTable("crm_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
