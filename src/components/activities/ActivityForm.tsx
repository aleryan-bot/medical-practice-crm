"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ACTIVITY_TYPE_CONFIG, ACTIVITY_TYPES } from "@/lib/constants";

const activitySchema = z.object({
  type: z.enum(["call", "email", "meeting", "note", "task"]),
  description: z.string().min(1, "Description is required"),
  contactId: z.string().min(1, "Contact is required"),
  scheduledAt: z.string(),
});

type ActivityFormData = z.infer<typeof activitySchema>;

interface ActivityFormProps {
  open: boolean;
  onClose: () => void;
  preselectedContactId?: string;
}

export function ActivityForm({ open, onClose, preselectedContactId }: ActivityFormProps) {
  const router = useRouter();
  const [contactsList, setContacts] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    if (open && !preselectedContactId) {
      fetch("/api/contacts")
        .then((r) => r.json())
        .then(setContacts);
    }
  }, [open, preselectedContactId]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<ActivityFormData>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: "note",
      description: "",
      contactId: preselectedContactId || "",
      scheduledAt: "",
    },
  });

  const onSubmit = async (data: ActivityFormData) => {
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: data.type,
          description: data.description,
          contactId: data.contactId,
          scheduledAt: data.scheduledAt || null,
        }),
      });

      if (!res.ok) throw new Error("Failed to create activity");

      toast.success("Activity logged");
      reset();
      onClose();
      router.refresh();
    } catch {
      toast.error("Could not log the activity");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Log Activity</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={watch("type")} onValueChange={(v) => v && setValue("type", v as ActivityFormData["type"])}>
              <SelectTrigger className="cursor-pointer"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ACTIVITY_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{ACTIVITY_TYPE_CONFIG[t].label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="activity-desc">Description *</Label>
            <Textarea
              id="activity-desc"
              {...register("description")}
              placeholder="What happened, or what needs to be done?"
              rows={3}
            />
            {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
          </div>

          {!preselectedContactId && (
            <div className="space-y-2">
              <Label>Contact *</Label>
              <Select value={watch("contactId")} onValueChange={(v) => v && setValue("contactId", v)}>
                <SelectTrigger className="cursor-pointer"><SelectValue placeholder="Select contact" /></SelectTrigger>
                <SelectContent>
                  {contactsList.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.contactId && <p className="text-xs text-destructive">{errors.contactId.message}</p>}
            </div>
          )}

          {watch("type") === "task" && (
            <div className="space-y-2">
              <Label>Due date</Label>
              <Input type="datetime-local" {...register("scheduledAt")} />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="cursor-pointer">
              {isSubmitting ? "Saving..." : "Log"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
