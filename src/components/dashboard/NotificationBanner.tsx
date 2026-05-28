"use client";

import Link from "next/link";
import { AlertCircle, Clock, ArrowRight } from "lucide-react";

interface NotificationBannerProps {
  overdue: number;
  today: number;
}

export function NotificationBanner({ overdue, today }: NotificationBannerProps) {
  if (overdue === 0 && today === 0) return null;

  return (
    <div className="space-y-2">
      {overdue > 0 && (
        <Link href="/contacts" className="block">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-red-50 border border-red-200 hover:bg-red-100 transition-colors cursor-pointer">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-red-800">
                {overdue} overdue task{overdue > 1 ? "s" : ""}
              </p>
              <p className="text-xs text-red-600">Need attention</p>
            </div>
            <ArrowRight className="h-4 w-4 text-red-400" />
          </div>
        </Link>
      )}

      {today > 0 && (
        <Link href="/contacts" className="block">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-orange-50 border border-orange-200 hover:bg-orange-100 transition-colors cursor-pointer">
            <Clock className="h-5 w-5 text-orange-600 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-orange-800">
                {today} task{today > 1 ? "s" : ""} due today
              </p>
            </div>
            <ArrowRight className="h-4 w-4 text-orange-400" />
          </div>
        </Link>
      )}
    </div>
  );
}
