import { HeartPulse } from "lucide-react";
import { NavLinks } from "./NavLinks";

export function Sidebar() {
  return (
    <aside className="hidden md:flex md:w-64 md:flex-col bg-[var(--sidebar)] text-[var(--sidebar-foreground)] min-h-screen">
      <div className="flex h-16 items-center gap-2 px-6 border-b border-[var(--sidebar-border)]">
        <HeartPulse className="h-6 w-6 text-[var(--sidebar-primary)]" />
        <span className="text-lg font-bold tracking-tight">Medical Practice CRM</span>
      </div>

      <NavLinks />

      <div className="px-4 py-4 border-t border-[var(--sidebar-border)]">
        <p className="text-xs text-[var(--sidebar-foreground)]/50">Medical Practice CRM</p>
      </div>
    </aside>
  );
}
