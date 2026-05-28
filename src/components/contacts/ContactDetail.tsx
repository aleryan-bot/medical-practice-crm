"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ContactForm } from "./ContactForm";
import { ActivityForm } from "@/components/activities/ActivityForm";
import {
  ArrowLeft,
  Mail,
  Phone,
  Building2,
  Calendar,
  FileText,
  Globe,
  MapPin,
  Briefcase,
  Users,
  Clock,
  CheckSquare,
  Pencil,
  Trash2,
  Plus,
  Copy,
  Check,
} from "lucide-react";
import { formatDate, formatRelativeDate, ACTIVITY_TYPE_CONFIG } from "@/lib/constants";
import { toast } from "sonner";
import type { ContactCategory, ContactStatus, ActivityType } from "@/types";

const activityIcons: Record<string, typeof Phone> = {
  call: Phone,
  email: Mail,
  meeting: Users,
  note: FileText,
  task: CheckSquare,
};

interface ContactDetailClientProps {
  contact: {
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
    ownerName?: string | null;
    createdAt: string | Date;
  };
  activities: Array<{
    id: string;
    type: string;
    description: string;
    scheduledAt: string | Date | null;
    completedAt: string | Date | null;
    createdAt: string | Date;
  }>;
}

export function ContactDetailClient({ contact, activities }: ContactDetailClientProps) {
  const router = useRouter();
  const [showEditForm, setShowEditForm] = useState(false);
  const [showActivityForm, setShowActivityForm] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = async (value: string, field: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast.success("Copied");
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error("Could not copy");
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this contact? This cannot be undone.")) return;
    try {
      const res = await fetch(`/api/contacts/${contact.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      toast.success("Contact deleted");
      router.push("/contacts");
    } catch {
      toast.error("Could not delete the contact");
    }
  };

  const handleCompleteActivity = async (activityId: string) => {
    try {
      const res = await fetch(`/api/activities/${activityId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completedAt: new Date().toISOString() }),
      });
      if (!res.ok) throw new Error("Error");
      toast.success("Activity completed");
      router.refresh();
    } catch {
      toast.error("Could not complete the activity");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/contacts")}
          className="cursor-pointer"
          aria-label="Back to contacts"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold">{contact.name}</h1>
            <StatusBadge category={contact.category} />
            <StatusBadge status={contact.status} />
          </div>
          {(contact.roleTitle || contact.organization) && (
            <p className="text-muted-foreground">
              {[contact.roleTitle, contact.organization].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowEditForm(true)} className="cursor-pointer">
            <Pencil className="h-4 w-4 mr-1" />
            Edit
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDelete}
            className="cursor-pointer text-destructive hover:text-destructive"
          >
            <Trash2 className="h-4 w-4 mr-1" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {contact.email && (
              <div className="flex items-center gap-2 text-sm">
                <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                <a href={`mailto:${contact.email}`} className="text-primary hover:underline flex-1 truncate">
                  {contact.email}
                </a>
                <button
                  onClick={() => handleCopy(contact.email!, "email")}
                  className="p-1 rounded hover:bg-muted cursor-pointer"
                  title="Copy email"
                >
                  {copiedField === "email" ? (
                    <Check className="h-3.5 w-3.5 text-green-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                </button>
              </div>
            )}
            {contact.phone && (
              <div className="flex items-center gap-2 text-sm">
                <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                <a href={`tel:${contact.phone}`} className="flex-1 text-primary hover:underline">
                  {contact.phone}
                </a>
                <button
                  onClick={() => handleCopy(contact.phone!, "phone")}
                  className="p-1 rounded hover:bg-muted cursor-pointer"
                  title="Copy phone"
                >
                  {copiedField === "phone" ? (
                    <Check className="h-3.5 w-3.5 text-green-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                </button>
              </div>
            )}
            {contact.organization && (
              <div className="flex items-center gap-2 text-sm">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <span>{contact.organization}</span>
              </div>
            )}
            {contact.roleTitle && (
              <div className="flex items-center gap-2 text-sm">
                <Briefcase className="h-4 w-4 text-muted-foreground" />
                <span>{contact.roleTitle}</span>
              </div>
            )}
            {contact.website && (
              <div className="flex items-center gap-2 text-sm">
                <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
                <a
                  href={contact.website.startsWith("http") ? contact.website : `https://${contact.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex-1 truncate"
                >
                  {contact.website}
                </a>
              </div>
            )}
            {contact.address && (
              <div className="flex items-start gap-2 text-sm">
                <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                <span>{contact.address}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span>Added {formatDate(contact.createdAt)}</span>
              {contact.ownerName && <span className="text-muted-foreground">· by {contact.ownerName}</span>}
            </div>
            {contact.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {contact.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                ))}
              </div>
            )}
            {contact.notes && (
              <div className="pt-2 border-t">
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">{contact.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Activity ({activities.length})</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setShowActivityForm(true)} className="cursor-pointer">
              <Plus className="h-4 w-4 mr-1" />
              Log
            </Button>
          </CardHeader>
          <CardContent>
            {activities.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No activity yet. Log a call, email, meeting, or note.
              </p>
            ) : (
              <div className="space-y-4">
                {activities.map((activity) => {
                  const Icon = activityIcons[activity.type] || FileText;
                  const config = ACTIVITY_TYPE_CONFIG[activity.type as ActivityType];
                  const isPending = !activity.completedAt && activity.scheduledAt;
                  return (
                    <div key={activity.id} className="flex gap-3">
                      <div className="rounded-full bg-muted p-2 h-fit shrink-0">
                        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">
                            {config?.label || activity.type}
                          </Badge>
                          {isPending && (
                            <Badge
                              variant="outline"
                              className="text-xs text-orange-600 border-orange-600 cursor-pointer"
                              onClick={() => handleCompleteActivity(activity.id)}
                            >
                              <Clock className="h-3 w-3 mr-1" />
                              Mark done
                            </Badge>
                          )}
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

      <ContactForm
        open={showEditForm}
        onClose={() => {
          setShowEditForm(false);
          router.refresh();
        }}
        initialData={{
          id: contact.id,
          name: contact.name,
          organization: contact.organization || "",
          roleTitle: contact.roleTitle || "",
          category: contact.category,
          email: contact.email || "",
          phone: contact.phone || "",
          status: contact.status,
          website: contact.website || "",
          address: contact.address || "",
          tags: contact.tags,
          notes: contact.notes || "",
        }}
      />

      <ActivityForm
        open={showActivityForm}
        onClose={() => {
          setShowActivityForm(false);
          router.refresh();
        }}
        preselectedContactId={contact.id}
      />
    </div>
  );
}
