import { db } from "@/db";
import { contacts, activities } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { KPICards } from "@/components/dashboard/KPICards";
import { CategoryBreakdown } from "@/components/dashboard/CategoryBreakdown";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { NotificationBanner } from "@/components/dashboard/NotificationBanner";
import { CATEGORIES } from "@/lib/constants";
import type { ContactCategory, DashboardStats } from "@/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const allContacts = await db.select().from(contacts);
  const allActivities = await db.select().from(activities);

  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<ContactCategory, number>;
  for (const c of allContacts) {
    if (c.category in byCategory) byCategory[c.category as ContactCategory]++;
  }

  const now = new Date().getTime();
  const startOfTomorrow = new Date();
  startOfTomorrow.setHours(24, 0, 0, 0);
  const openTaskList = allActivities.filter((a) => a.scheduledAt && !a.completedAt);
  const overdue = openTaskList.filter((a) => a.scheduledAt!.getTime() < now).length;
  const today = openTaskList.filter(
    (a) => a.scheduledAt!.getTime() >= now && a.scheduledAt!.getTime() < startOfTomorrow.getTime(),
  ).length;

  const stats: DashboardStats = {
    totalContacts: allContacts.length,
    activeContacts: allContacts.filter((c) => c.status === "active").length,
    prospectiveContacts: allContacts.filter((c) => c.status === "prospective").length,
    openTasks: openTaskList.length,
    byCategory,
    recentActivityCount: allActivities.length,
  };

  const recentActivities = await db
    .select({
      id: activities.id,
      type: activities.type,
      description: activities.description,
      contactName: contacts.name,
      createdAt: activities.createdAt,
    })
    .from(activities)
    .leftJoin(contacts, eq(activities.contactId, contacts.id))
    .orderBy(desc(activities.createdAt))
    .limit(5);

  const isFirstRun = allContacts.length === 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Overview of your clinic relationships</p>
      </div>

      {isFirstRun && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-6">
          <h2 className="text-lg font-semibold mb-2">Welcome to Medical Practice CRM</h2>
          <p className="text-sm text-muted-foreground">
            Add your first contact from the Contacts page to get started. Track vendors, insurance
            partners, media, community, and government contacts all in one place.
          </p>
        </div>
      )}

      <NotificationBanner overdue={overdue} today={today} />

      <KPICards stats={stats} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <CategoryBreakdown byCategory={byCategory} total={allContacts.length} />
        <RecentActivity
          activities={
            recentActivities as Array<{
              id: string;
              type: string;
              description: string;
              contactName: string | null;
              createdAt: string | Date;
            }>
          }
        />
      </div>
    </div>
  );
}
