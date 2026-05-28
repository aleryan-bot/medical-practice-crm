"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { ActivityForm } from "@/components/activities/ActivityForm";
import {
  Phone,
  Mail,
  Users,
  FileText,
  Clock,
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  Activity,
  Plus,
} from "lucide-react";
import { formatRelativeDate, formatDate, ACTIVITY_TYPE_CONFIG } from "@/lib/constants";
import type { ActivityType } from "@/types";

const typeIcons: Record<string, typeof Phone> = {
  call: Phone,
  email: Mail,
  meeting: Users,
  note: FileText,
  task: CheckSquare,
};

interface ActivityItem {
  id: string;
  type: string;
  description: string;
  contactName: string | null;
  contactId: string;
  scheduledAt: string | Date | null;
  completedAt: string | Date | null;
  createdAt: string | Date;
}

function toTime(d: string | Date | null): number | null {
  if (!d) return null;
  const t = (d instanceof Date ? d : new Date(d)).getTime();
  return isNaN(t) ? null : t;
}

export default function ActivitiesPage() {
  const [allActivities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const loadData = () => {
    fetch("/api/activities")
      .then((r) => r.json())
      .then((acts) => {
        setActivities(acts);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  const now = new Date().getTime();
  const endOfToday = new Date();
  endOfToday.setHours(24, 0, 0, 0);
  const openTasks = allActivities.filter((a) => a.scheduledAt && !a.completedAt);
  const overdue = openTasks.filter((a) => {
    const t = toTime(a.scheduledAt);
    return t !== null && t < now;
  });
  const today = openTasks.filter((a) => {
    const t = toTime(a.scheduledAt);
    return t !== null && t >= now && t < endOfToday.getTime();
  });

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Activity</h1>
        </div>
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 bg-muted rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Activity</h1>
          <p className="text-muted-foreground">
            Interaction history and upcoming tasks
          </p>
        </div>
        <Button onClick={() => setShowForm(true)} className="cursor-pointer">
          <Plus className="h-4 w-4 mr-2" />
          Log
        </Button>
      </div>

      <ActivityForm
        open={showForm}
        onClose={() => {
          setShowForm(false);
          loadData();
        }}
      />

      {(overdue.length > 0 || today.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {overdue.length > 0 && (
            <Card className="border-destructive/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2 text-destructive">
                  <AlertCircle className="h-4 w-4" />
                  Overdue ({overdue.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {overdue.map((f) => (
                  <div key={f.id} className="p-2 rounded bg-destructive/5 text-sm">
                    <p className="font-medium">{f.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {f.contactName} &middot; {formatDate(f.scheduledAt)}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {today.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2 text-orange-600">
                  <Clock className="h-4 w-4" />
                  Due today ({today.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {today.map((f) => (
                  <div key={f.id} className="p-2 rounded bg-orange-50 text-sm">
                    <p className="font-medium">{f.description}</p>
                    <p className="text-xs text-muted-foreground">{f.contactName}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {allActivities.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No activity yet"
              description="Activity appears here when you log calls, emails, meetings, or notes."
            />
          ) : (
            <div className="space-y-4">
              {allActivities.map((activity) => {
                const Icon = typeIcons[activity.type] || FileText;
                const config = ACTIVITY_TYPE_CONFIG[activity.type as ActivityType];
                return (
                  <div key={activity.id} className="flex gap-3 items-start">
                    <div className="rounded-full bg-muted p-2 shrink-0">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary" className="text-xs">
                          {config?.label || activity.type}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {activity.contactName}
                        </span>
                        {activity.completedAt ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                        ) : activity.scheduledAt ? (
                          <Clock className="h-3.5 w-3.5 text-orange-600" />
                        ) : null}
                      </div>
                      <p className="text-sm mt-1 whitespace-pre-wrap">{activity.description}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {formatRelativeDate(activity.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
