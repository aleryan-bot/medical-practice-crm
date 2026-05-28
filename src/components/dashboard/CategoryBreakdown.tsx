"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORY_CONFIG, CATEGORIES } from "@/lib/constants";
import type { ContactCategory } from "@/types";

interface CategoryBreakdownProps {
  byCategory: Record<ContactCategory, number>;
  total: number;
}

export function CategoryBreakdown({ byCategory, total }: CategoryBreakdownProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Contacts by Category</CardTitle>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No contacts yet</p>
        ) : (
          <div className="space-y-3">
            {CATEGORIES.map((cat) => {
              const count = byCategory[cat] || 0;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              const config = CATEGORY_CONFIG[cat];
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span>{config.label}</span>
                    <span className="text-muted-foreground">{count}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: config.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
