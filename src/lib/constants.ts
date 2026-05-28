import type { ContactCategory, ContactStatus, ActivityType } from "@/types";

export const CATEGORY_CONFIG: Record<
  ContactCategory,
  { label: string; color: string; bgColor: string }
> = {
  media: { label: "Media", color: "#7c3aed", bgColor: "#f5f3ff" },
  vendor: { label: "Vendor / Supplier", color: "#0891b2", bgColor: "#ecfeff" },
  insurance: { label: "Insurance", color: "#2563eb", bgColor: "#eff6ff" },
  community: { label: "Community Partner", color: "#16a34a", bgColor: "#f0fdf4" },
  government: { label: "Government / Regulatory", color: "#b45309", bgColor: "#fffbeb" },
};

export const STATUS_CONFIG: Record<
  ContactStatus,
  { label: string; color: string; bgColor: string }
> = {
  active: { label: "Active", color: "#16a34a", bgColor: "#f0fdf4" },
  inactive: { label: "Inactive", color: "#64748b", bgColor: "#f1f5f9" },
  prospective: { label: "Prospective", color: "#ea580c", bgColor: "#fff7ed" },
};

export const ACTIVITY_TYPE_CONFIG: Record<
  ActivityType,
  { label: string; icon: string }
> = {
  call: { label: "Call", icon: "Phone" },
  email: { label: "Email", icon: "Mail" },
  meeting: { label: "Meeting", icon: "Users" },
  note: { label: "Note", icon: "FileText" },
  task: { label: "Task", icon: "CheckSquare" },
};

export const CATEGORIES = Object.keys(CATEGORY_CONFIG) as ContactCategory[];
export const STATUSES = Object.keys(STATUS_CONFIG) as ContactStatus[];
export const ACTIVITY_TYPES = Object.keys(ACTIVITY_TYPE_CONFIG) as ActivityType[];

export function formatDate(date: Date | string | null): string {
  if (!date) return "-";
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatRelativeDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return formatDate(date);
}
