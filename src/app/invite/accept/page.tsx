import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { isInviteValid } from "@/lib/invite";
import { AcceptInviteForm } from "@/components/auth/AcceptInviteForm";

export default async function AcceptInvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  let valid = false;
  let email = "";
  if (token) {
    const [user] = await db.select().from(users).where(eq(users.inviteToken, token));
    if (user && isInviteValid(token, user.inviteToken, user.inviteExpiresAt)) {
      valid = true;
      email = user.email;
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm rounded-xl border bg-background p-8 shadow-sm">
        <h1 className="mb-1 text-xl font-semibold">Medical Practice CRM</h1>
        {valid ? (
          <>
            <p className="mb-6 text-sm text-muted-foreground">
              Welcome! Set a password to activate your account.
            </p>
            <AcceptInviteForm token={token!} email={email} />
          </>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            This invite link is invalid or has expired. Please ask your administrator for a new one.
          </p>
        )}
      </div>
    </div>
  );
}
