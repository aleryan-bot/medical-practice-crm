"use client";

import { Badge } from "@/components/ui/badge";
import type { ContactCategory, ContactStatus } from "@/types";
import { CATEGORY_CONFIG, STATUS_CONFIG } from "@/lib/constants";

interface StatusBadgeProps {
  category?: ContactCategory;
  status?: ContactStatus;
  size?: "sm" | "md";
}

export function StatusBadge({ category, status, size = "md" }: StatusBadgeProps) {
  const config = category ? CATEGORY_CONFIG[category] : status ? STATUS_CONFIG[status] : null;
  if (!config) return null;

  return (
    <Badge
      variant="outline"
      className={size === "sm" ? "text-xs px-1.5 py-0" : ""}
      style={{
        color: config.color,
        backgroundColor: config.bgColor,
        borderColor: config.color,
      }}
    >
      {config.label}
    </Badge>
  );
}
