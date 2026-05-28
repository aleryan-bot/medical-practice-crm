import { db } from "@/db";
import { contacts } from "@/db/schema";
import { desc } from "drizzle-orm";
import { formatDate, CATEGORY_CONFIG, STATUS_CONFIG } from "@/lib/constants";
import { requireUser } from "@/lib/session";
import type { ContactCategory, ContactStatus } from "@/types";

function escapeCSV(value: string | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCSV(headers: string[], rows: string[][]): string {
  const headerLine = headers.map(escapeCSV).join(",");
  const dataLines = rows.map((row) => row.map(escapeCSV).join(","));
  return [headerLine, ...dataLines].join("\n");
}

export async function GET() {
  try {
    await requireUser();
  } catch (response) {
    return response as Response;
  }

  const today = new Date().toISOString().split("T")[0];

  const allContacts = await db
    .select()
    .from(contacts)
    .orderBy(desc(contacts.createdAt));

  const headers = [
    "Name",
    "Organization",
    "Role / Title",
    "Category",
    "Status",
    "Email",
    "Phone",
    "Website",
    "Address",
    "Tags",
    "Notes",
    "Date added",
  ];

  const rows = allContacts.map((c) => [
    c.name,
    c.organization || "",
    c.roleTitle || "",
    CATEGORY_CONFIG[c.category as ContactCategory]?.label || c.category,
    STATUS_CONFIG[c.status as ContactStatus]?.label || c.status,
    c.email || "",
    c.phone || "",
    c.website || "",
    c.address || "",
    (c.tags || []).join("; "),
    c.notes || "",
    formatDate(c.createdAt),
  ]);

  const csv = buildCSV(headers, rows);

  return new Response("﻿" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="contacts-${today}.csv"`,
    },
  });
}
