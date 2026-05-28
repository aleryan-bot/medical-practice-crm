"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function InviteUserForm() {
  const router = useRouter();
  const [role, setRole] = useState("staff");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [copied, setCopied] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setInviteUrl("");
    const data = new FormData(e.currentTarget);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: String(data.get("email") || ""),
        name: String(data.get("name") || ""),
        role,
      }),
    });
    setLoading(false);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || "Could not create the invite.");
      return;
    }
    setInviteUrl(json.inviteUrl);
    (e.target as HTMLFormElement).reset();
    setRole("staff");
    router.refresh();
  }

  async function copyLink() {
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-xl border bg-background p-6">
      <h2 className="mb-1 text-base font-semibold">Invite a team member</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        We&apos;ll create a one-time link. Share it with them so they can set their password.
      </p>
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" placeholder="name@clinic.com" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="name">Name (optional)</Label>
          <Input id="name" name="name" type="text" placeholder="Full name" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="role">Role</Label>
          <Select value={role} onValueChange={(value) => setRole(value ?? "staff")}>
            <SelectTrigger id="role" className="w-full sm:w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="staff">Staff</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={loading} className="sm:col-span-3 sm:w-fit">
          {loading ? "Creating..." : "Create invite link"}
        </Button>
      </form>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {inviteUrl && (
        <div className="mt-4 rounded-lg border bg-muted/40 p-3">
          <p className="mb-2 text-sm font-medium">Invite link ready — copy and send it:</p>
          <div className="flex items-center gap-2">
            <Input readOnly value={inviteUrl} className="text-xs" />
            <Button type="button" variant="outline" onClick={copyLink}>
              {copied ? "Copied!" : "Copy"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
