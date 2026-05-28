import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "../src/db/client";
import { users } from "../src/db/schema";
import { hashPassword } from "../src/lib/password";

function arg(name: string): string | undefined {
  const match = process.argv.find((a) => a.startsWith(`--${name}=`));
  return match?.split("=").slice(1).join("=");
}

async function main() {
  const email = arg("email")?.toLowerCase().trim();
  const password = arg("password");
  const name = arg("name") || "Admin";
  if (!email || !password) {
    console.error('Usage: npm run create-admin -- --email=you@clinic.com --password=secret [--name="Full Name"]');
    process.exit(1);
  }
  const [existing] = await db.select().from(users).where(eq(users.email, email));
  const passwordHash = await hashPassword(password);
  if (existing) {
    await db.update(users)
      .set({ role: "admin", status: "active", passwordHash, name, inviteToken: null, inviteExpiresAt: null })
      .where(eq(users.id, existing.id));
    console.log(`Updated ${email} to active admin.`);
  } else {
    await db.insert(users).values({ email, name, role: "admin", status: "active", passwordHash });
    console.log(`Created admin ${email}.`);
  }
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
