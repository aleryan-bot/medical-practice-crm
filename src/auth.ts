import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
import { authEdgeConfig } from "./auth-edge";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authEdgeConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(creds) {
        const email = String(creds?.email || "").toLowerCase().trim();
        const password = String(creds?.password || "");
        if (!email || !password) return null;
        const [user] = await db.select().from(users).where(eq(users.email, email));
        if (!user || user.status !== "active" || !user.passwordHash) return null;
        const ok = await verifyPassword(password, user.passwordHash);
        if (!ok) return null;
        return { id: user.id, email: user.email, name: user.name ?? undefined };
      },
    }),
  ],
  callbacks: {
    ...authEdgeConfig.callbacks,
    async jwt({ token }) {
      // Re-read role/status from DB each time so changes apply without re-login.
      if (token.sub) {
        const [u] = await db.select().from(users).where(eq(users.id, token.sub));
        if (u) {
          token.role = u.role as "admin" | "staff";
          token.status = u.status as "invited" | "active";
        } else {
          token.role = undefined;
          token.status = undefined;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub as string;
        session.user.role = token.role as "admin" | "staff" | undefined;
        session.user.status = token.status as "invited" | "active" | undefined;
      }
      return session;
    },
  },
});
