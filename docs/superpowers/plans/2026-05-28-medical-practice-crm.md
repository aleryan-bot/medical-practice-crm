# Medical Practice CRM Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the local, single-user, Spanish sales CRM (Auto-CRM) into **Medical Practice CRM** — an English, web-deployed (Vercel + Neon Postgres), multi-user clinic relationship manager with invite-only password auth, roles, and record ownership.

**Architecture:** Keep Next.js 16 / React 19 / Drizzle / shadcn. Swap the Drizzle schema and client from SQLite (sync `better-sqlite3`) to Postgres (async `@neondatabase/serverless`). Add Auth.js v5 Credentials auth with bcrypt, JWT sessions, and middleware. Remove deals/pipeline/scoring. Reshape contacts into clinic categories with ownership. Add invite flow and an admin Users page.

**Tech Stack:** Next.js 16, React 19, TypeScript (strict), Drizzle ORM (`pg-core`), `@neondatabase/serverless`, drizzle-kit, Auth.js v5 (`next-auth@beta`), bcryptjs, zod, Vitest, Tailwind v4, shadcn/ui.

**Reference spec:** `docs/superpowers/specs/2026-05-28-medical-practice-crm-design.md`

---

## Important conventions for the implementer

- **Async DB everywhere.** Postgres Drizzle calls are `await`ed. Replace every `.all()`/`.get()`/`.run()` with `await` + array/`[0]` access. Every API route handler that touches the DB must be `async` (they already are) and `await` its queries.
- **No local file DB.** Do not write to `data/`. All persistence is Neon.
- **Server-side authz.** Every mutating API route must call the session/permission helpers — never trust the client.
- **Run the dev server with a real `DATABASE_URL`.** Tasks that need the DB assume `.env.local` has `DATABASE_URL` (Neon) and `AUTH_SECRET` set (see Task 1).

---

## File Structure

**Created:**
- `src/db/client.ts` — Neon Postgres Drizzle client (replaces logic in `src/db/index.ts`)
- `src/auth.ts` — Auth.js config (providers, callbacks)
- `src/auth-edge.ts` — lightweight auth config for middleware (no DB/bcrypt)
- `src/middleware.ts` — route protection
- `src/app/api/auth/[...nextauth]/route.ts` — Auth.js handlers
- `src/lib/password.ts` — bcrypt hash/verify
- `src/lib/invite.ts` — invite token generation/validation
- `src/lib/permissions.ts` — ownership/role checks
- `src/lib/session.ts` — server helpers: `requireUser()`, `requireAdmin()`
- `src/app/login/page.tsx` — sign-in page
- `src/components/auth/LoginForm.tsx`
- `src/app/invite/accept/page.tsx` — set-password page
- `src/components/auth/AcceptInviteForm.tsx`
- `src/app/users/page.tsx` — admin users page
- `src/components/users/UsersTable.tsx`
- `src/components/users/InviteUserForm.tsx`
- `src/app/api/users/route.ts` — list/invite
- `src/app/api/users/[id]/route.ts` — role change / deactivate / reset link
- `src/app/api/invite/accept/route.ts` — accept invite
- `scripts/create-admin.ts` — bootstrap first admin
- Test files under `src/**/__tests__/` or `*.test.ts`
- `vitest.config.ts`, `src/test/setup.ts`

**Modified:**
- `src/db/schema.ts` — pg-core; users/contacts/activities/crmSettings; drop deals/pipeline
- `src/db/index.ts` — re-export from `client.ts` (keep `@/db` import path working)
- `src/types/index.ts` — new types; remove Deal/PipelineStage/sales types
- `src/lib/constants.ts` — English; category/status/activity configs; remove sales configs
- `drizzle.config.ts` — postgres dialect
- `package.json` — deps + scripts
- `src/app/layout.tsx` — branding/metadata/SessionProvider
- `src/components/layout/Sidebar.tsx`, `Header.tsx`, `MobileNav.tsx` — nav, brand, user menu
- `src/app/page.tsx` + `src/components/dashboard/*` — clinic KPIs
- `src/app/contacts/**`, `src/components/contacts/*` — categories/filters/ownership
- `src/app/activities/**`, `src/components/activities/*` — remove deal link
- `src/app/api/contacts/**`, `src/app/api/activities/**` — async + authz
- `src/app/api/export/route.ts`, `src/app/api/import/route.ts` — async + new fields
- `README.md`, `CLAUDE.md` — rebrand/English

**Deleted:**
- `src/app/deals/`, `src/app/pipeline/`
- `src/components/deals/`, `src/components/pipeline/`
- `src/app/api/deals/`, `src/app/api/pipeline/`, `src/app/api/classify/`, `src/app/api/followups/`, `src/app/api/digest/`, `src/app/api/webhook/`
- `src/lib/scoring.ts`, `src/lib/claude.ts`
- `src/components/dashboard/PipelineChart.tsx`
- `.claude/commands/analyze-pipeline.md`, `add-lead.md`, `daily-briefing.md`, `connect.md`, `digest.md`, `setup.md`, `customize.md` (sales-oriented; keep/replace `import-contacts.md` only)

---

## Phase 0 — Setup

### Task 1: Dependencies, env, and Vitest

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`, `src/test/setup.ts`, `.env.local.example`

- [ ] **Step 1: Install/remove dependencies**

Run:
```bash
npm install @neondatabase/serverless drizzle-orm@latest next-auth@beta bcryptjs zod
npm install -D vitest @vitest/coverage-v8 @types/bcryptjs tsx
npm uninstall better-sqlite3 @types/better-sqlite3 @anthropic-ai/sdk
```
Expected: installs succeed; `better-sqlite3` removed from `package.json`.

- [ ] **Step 2: Add scripts to `package.json`**

In `"scripts"`, set/replace:
```json
"dev": "next dev",
"build": "next build",
"start": "next start",
"lint": "eslint",
"test": "vitest run",
"test:watch": "vitest",
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate",
"db:push": "drizzle-kit push",
"create-admin": "tsx scripts/create-admin.ts"
```
Remove the old `init`, `init:seed`, `seed`, `local`, `mcp`, `postinstall` scripts.

- [ ] **Step 3: Create `vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./src/test/setup.ts"],
    globals: true,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
```

- [ ] **Step 4: Create `src/test/setup.ts`**

```ts
process.env.AUTH_SECRET = process.env.AUTH_SECRET || "test-secret-do-not-use-in-prod";
```

- [ ] **Step 5: Create `.env.local.example`**

```bash
# Neon Postgres connection string (pooled)
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=require"
# Auth.js session secret: generate with `openssl rand -base64 32`
AUTH_SECRET="replace-me"
```

- [ ] **Step 6: Create your own `.env.local`**

Copy `.env.local.example` to `.env.local` and fill in a real Neon `DATABASE_URL` and a generated `AUTH_SECRET`. (Provision a free Neon project at neon.tech first.)

- [ ] **Step 7: Verify Vitest runs**

Run: `npm test`
Expected: "No test files found" (exit 0) — Vitest is wired up.

- [ ] **Step 8: Commit**

```bash
git add package.json package-lock.json vitest.config.ts src/test/setup.ts .env.local.example
git commit -m "chore: swap deps to postgres/auth stack, add vitest"
```

---

## Phase 1 — Data layer

### Task 2: Rewrite Drizzle schema for Postgres + clinic model

**Files:**
- Modify: `src/db/schema.ts`
- Modify: `drizzle.config.ts`

- [ ] **Step 1: Replace `src/db/schema.ts` entirely**

```ts
import { pgTable, text, timestamp, integer } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text("email").notNull().unique(),
  name: text("name"),
  role: text("role").notNull().default("staff"), // "admin" | "staff"
  passwordHash: text("password_hash"),
  status: text("status").notNull().default("invited"), // "invited" | "active"
  inviteToken: text("invite_token"),
  inviteExpiresAt: timestamp("invite_expires_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const contacts = pgTable("contacts", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  organization: text("organization"),
  roleTitle: text("role_title"),
  category: text("category").notNull().default("vendor"), // media|vendor|insurance|community|government
  email: text("email"),
  phone: text("phone"),
  status: text("status").notNull().default("active"), // active|inactive|prospective
  website: text("website"),
  address: text("address"),
  tags: text("tags").array().notNull().default([]),
  notes: text("notes"),
  ownerId: text("owner_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const activities = pgTable("activities", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").notNull(), // call|email|meeting|note|task
  description: text("description").notNull(),
  contactId: text("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  ownerId: text("owner_id").notNull().references(() => users.id),
  scheduledAt: timestamp("scheduled_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const crmSettings = pgTable("crm_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
```

Note: `integer` import is intentionally kept available if needed later but unused; remove the import if ESLint flags it.

- [ ] **Step 2: Update `drizzle.config.ts`**

```ts
import { defineConfig } from "drizzle-kit";
import "dotenv/config";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
```

Install dotenv for drizzle-kit CLI: `npm install -D dotenv`

- [ ] **Step 3: Commit**

```bash
git add src/db/schema.ts drizzle.config.ts package.json package-lock.json
git commit -m "feat: postgres schema with users/contacts/activities, clinic fields"
```

### Task 3: Neon Drizzle client

**Files:**
- Create: `src/db/client.ts`
- Modify: `src/db/index.ts`

- [ ] **Step 1: Create `src/db/client.ts`**

```ts
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}

const sql = neon(process.env.DATABASE_URL);
export const db = drizzle(sql, { schema });
```

- [ ] **Step 2: Replace `src/db/index.ts` with a re-export**

```ts
export { db } from "./client";
export * as schema from "./schema";
```

This keeps every existing `import { db } from "@/db"` working.

- [ ] **Step 3: Generate and run the first migration**

Run:
```bash
npm run db:generate
npm run db:migrate
```
Expected: a migration file appears in `drizzle/`; migrate prints applied migration; tables exist in Neon. (Verify in the Neon dashboard SQL editor: `\dt` shows users, contacts, activities, crm_settings.)

- [ ] **Step 4: Commit**

```bash
git add src/db/client.ts src/db/index.ts drizzle/
git commit -m "feat: neon postgres drizzle client + initial migration"
```

### Task 4: Update shared types

**Files:**
- Modify: `src/types/index.ts`

- [ ] **Step 1: Replace `src/types/index.ts` entirely**

```ts
export type Role = "admin" | "staff";
export type UserStatus = "invited" | "active";
export type ContactCategory = "media" | "vendor" | "insurance" | "community" | "government";
export type ContactStatus = "active" | "inactive" | "prospective";
export type ActivityType = "call" | "email" | "meeting" | "note" | "task";

export interface User {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  status: UserStatus;
  createdAt: Date;
}

export interface Contact {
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
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Activity {
  id: string;
  type: ActivityType;
  description: string;
  contactId: string;
  ownerId: string;
  scheduledAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}

export interface ContactWithActivities extends Contact {
  activities?: Activity[];
  ownerName?: string | null;
}

export interface DashboardStats {
  totalContacts: number;
  byCategory: Record<ContactCategory, number>;
  upcomingFollowUps: number;
  recentActivityCount: number;
}
```

- [ ] **Step 2: Verify typecheck surfaces the expected breakages**

Run: `npx tsc --noEmit`
Expected: errors ONLY in files that reference removed types (deals/pipeline/scoring/constants). These are fixed in later tasks. Note the list — it is your checklist for Phases 7–10.

- [ ] **Step 3: Commit**

```bash
git add src/types/index.ts
git commit -m "feat: clinic CRM types; remove sales types"
```

---

## Phase 2 — Auth core

### Task 5: Password hashing utility (TDD)

**Files:**
- Create: `src/lib/password.ts`
- Test: `src/lib/password.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("password", () => {
  it("hashes and verifies a correct password", async () => {
    const hash = await hashPassword("s3cret!");
    expect(hash).not.toBe("s3cret!");
    expect(await verifyPassword("s3cret!", hash)).toBe(true);
  });

  it("rejects an incorrect password", async () => {
    const hash = await hashPassword("s3cret!");
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/password.test.ts`
Expected: FAIL — cannot find module `./password`.

- [ ] **Step 3: Implement `src/lib/password.ts`**

```ts
import bcrypt from "bcryptjs";

const ROUNDS = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/password.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/password.ts src/lib/password.test.ts
git commit -m "feat: bcrypt password hashing utility"
```

### Task 6: Invite token utility (TDD)

**Files:**
- Create: `src/lib/invite.ts`
- Test: `src/lib/invite.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { generateInvite, isInviteValid } from "./invite";

describe("invite", () => {
  it("generates a token and a future expiry", () => {
    const { token, expiresAt } = generateInvite();
    expect(token).toHaveLength(64);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("validates an unexpired token match", () => {
    const future = new Date(Date.now() + 1000 * 60);
    expect(isInviteValid("abc", "abc", future)).toBe(true);
  });

  it("rejects a mismatched token", () => {
    const future = new Date(Date.now() + 1000 * 60);
    expect(isInviteValid("abc", "xyz", future)).toBe(false);
  });

  it("rejects an expired token", () => {
    const past = new Date(Date.now() - 1000);
    expect(isInviteValid("abc", "abc", past)).toBe(false);
  });

  it("rejects when stored token/expiry are null", () => {
    expect(isInviteValid("abc", null, null)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/invite.test.ts`
Expected: FAIL — cannot find module `./invite`.

- [ ] **Step 3: Implement `src/lib/invite.ts`**

```ts
import { randomBytes } from "crypto";

const INVITE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export function generateInvite(): { token: string; expiresAt: Date } {
  const token = randomBytes(32).toString("hex"); // 64 hex chars
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
  return { token, expiresAt };
}

export function isInviteValid(
  provided: string,
  stored: string | null,
  expiresAt: Date | null,
): boolean {
  if (!stored || !expiresAt) return false;
  if (provided !== stored) return false;
  return expiresAt.getTime() > Date.now();
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/invite.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/invite.ts src/lib/invite.test.ts
git commit -m "feat: invite token generation and validation"
```

### Task 7: Permissions helper (TDD)

**Files:**
- Create: `src/lib/permissions.ts`
- Test: `src/lib/permissions.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { canEditRecord, isAdmin } from "./permissions";

const admin = { id: "u1", role: "admin" as const };
const staff = { id: "u2", role: "staff" as const };

describe("permissions", () => {
  it("admin can edit any record", () => {
    expect(canEditRecord(admin, "someone-else")).toBe(true);
  });

  it("staff can edit own record", () => {
    expect(canEditRecord(staff, "u2")).toBe(true);
  });

  it("staff cannot edit others' records", () => {
    expect(canEditRecord(staff, "u1")).toBe(false);
  });

  it("isAdmin reflects role", () => {
    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(staff)).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/permissions.test.ts`
Expected: FAIL — cannot find module `./permissions`.

- [ ] **Step 3: Implement `src/lib/permissions.ts`**

```ts
import type { Role } from "@/types";

export interface Actor {
  id: string;
  role: Role;
}

export function isAdmin(actor: Actor): boolean {
  return actor.role === "admin";
}

export function canEditRecord(actor: Actor, ownerId: string): boolean {
  return actor.role === "admin" || actor.id === ownerId;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/permissions.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/permissions.ts src/lib/permissions.test.ts
git commit -m "feat: role/ownership permission helpers"
```

### Task 8: Auth.js configuration

**Files:**
- Create: `src/auth-edge.ts`, `src/auth.ts`, `src/app/api/auth/[...nextauth]/route.ts`
- Create: `src/types/next-auth.d.ts`

- [ ] **Step 1: Create `src/auth-edge.ts` (edge-safe, no DB/bcrypt)**

```ts
import type { NextAuthConfig } from "next-auth";

export const authEdgeConfig: NextAuthConfig = {
  providers: [],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  callbacks: {
    authorized({ auth }) {
      return !!auth?.user;
    },
  },
};
```

- [ ] **Step 2: Create `src/auth.ts` (full config with Credentials + DB)**

```ts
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
          token.role = u.role;
          token.status = u.status;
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
```

- [ ] **Step 3: Create `src/app/api/auth/[...nextauth]/route.ts`**

```ts
import { handlers } from "@/auth";
export const { GET, POST } = handlers;
```

- [ ] **Step 4: Create `src/types/next-auth.d.ts`**

```ts
import type { Role, UserStatus } from "@/types";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email?: string | null;
      name?: string | null;
      role?: Role;
      status?: UserStatus;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: Role;
    status?: UserStatus;
  }
}
```

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit src/auth.ts 2>&1 | head -20` (or full `npx tsc --noEmit` ignoring known sales-file errors)
Expected: no errors in `src/auth.ts`, `src/auth-edge.ts`, or the route file.

- [ ] **Step 6: Commit**

```bash
git add src/auth.ts src/auth-edge.ts "src/app/api/auth/[...nextauth]/route.ts" src/types/next-auth.d.ts
git commit -m "feat: auth.js credentials config with jwt role refresh"
```

### Task 9: Route-protection middleware

**Files:**
- Create: `src/middleware.ts`

- [ ] **Step 1: Create `src/middleware.ts`**

```ts
import NextAuth from "next-auth";
import { authEdgeConfig } from "@/auth-edge";

const { auth } = NextAuth(authEdgeConfig);

const PUBLIC_PREFIXES = ["/login", "/invite/accept", "/api/auth"];

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isPublic = PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
  if (isPublic) return;
  if (!req.auth?.user) {
    const url = new URL("/login", req.nextUrl.origin);
    return Response.redirect(url);
  }
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
```

- [ ] **Step 2: Manual verification**

Run: `npm run dev`, open `http://localhost:3000/contacts` in a private window.
Expected: redirect to `/login` (page will 404 until Task 12 — that's fine; the redirect itself proves middleware works). Stop the server.

- [ ] **Step 3: Commit**

```bash
git add src/middleware.ts
git commit -m "feat: middleware redirects unauthenticated users to /login"
```

### Task 10: Server session helpers

**Files:**
- Create: `src/lib/session.ts`

- [ ] **Step 1: Create `src/lib/session.ts`**

```ts
import { auth } from "@/auth";
import type { Actor } from "@/lib/permissions";

export async function getActor(): Promise<Actor | null> {
  const session = await auth();
  if (!session?.user?.id || !session.user.role || session.user.status !== "active") {
    return null;
  }
  return { id: session.user.id, role: session.user.role };
}

export async function requireUser(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) throw new Response("Unauthorized", { status: 401 });
  return actor;
}

export async function requireAdmin(): Promise<Actor> {
  const actor = await requireUser();
  if (actor.role !== "admin") throw new Response("Forbidden", { status: 403 });
  return actor;
}
```

Note: API routes call these inside a `try/catch` that returns the thrown `Response` (see helper usage pattern in Task 16).

- [ ] **Step 2: Commit**

```bash
git add src/lib/session.ts
git commit -m "feat: server-side session/role guards"
```

---

## Phase 3 — Bootstrap admin

### Task 11: `create-admin` script

**Files:**
- Create: `scripts/create-admin.ts`

- [ ] **Step 1: Create `scripts/create-admin.ts`**

```ts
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
```

- [ ] **Step 2: Run it to create your admin**

Run: `npm run create-admin -- --email=you@clinic.com --password='ChangeMe123!' --name="Your Name"`
Expected: "Created admin you@clinic.com." Verify in Neon: `SELECT email, role, status FROM users;`

- [ ] **Step 3: Commit**

```bash
git add scripts/create-admin.ts
git commit -m "feat: create-admin bootstrap script"
```

---

## Phase 4 — Login & invite flow

### Task 12: Login page

**Files:**
- Create: `src/app/login/page.tsx`, `src/components/auth/LoginForm.tsx`

- [ ] **Step 1: Create `src/components/auth/LoginForm.tsx`**

```tsx
"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const data = new FormData(e.currentTarget);
    const res = await signIn("credentials", {
      email: String(data.get("email")),
      password: String(data.get("password")),
      redirect: false,
    });
    setLoading(false);
    if (res?.error) {
      setError("Invalid email or password.");
      return;
    }
    router.push(params.get("callbackUrl") || "/");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
```

- [ ] **Step 2: Create `src/app/login/page.tsx`**

```tsx
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm rounded-xl border bg-background p-8 shadow-sm">
        <h1 className="mb-1 text-xl font-semibold">Medical Practice CRM</h1>
        <p className="mb-6 text-sm text-muted-foreground">Sign in to continue</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Manual verification**

Run `npm run dev`, go to `/login`, sign in with the admin from Task 11.
Expected: redirect to `/` (dashboard may error until Phase 9 — acceptable; check you are NOT redirected back to `/login`, proving the session works).

- [ ] **Step 4: Commit**

```bash
git add src/app/login src/components/auth/LoginForm.tsx
git commit -m "feat: login page with credentials sign-in"
```

### Task 13: Invite accept API (TDD on validation) + route

**Files:**
- Create: `src/app/api/invite/accept/route.ts`

- [ ] **Step 1: Implement `src/app/api/invite/accept/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { isInviteValid } from "@/lib/invite";
import { hashPassword } from "@/lib/password";

export async function POST(request: NextRequest) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const token = String(body.token || "");
  const name = String(body.name || "").trim();
  const password = String(body.password || "");
  if (!token || !name || password.length < 8) {
    return NextResponse.json({ error: "Name and an 8+ character password are required." }, { status: 400 });
  }
  const [user] = await db.select().from(users).where(eq(users.inviteToken, token));
  if (!user || !isInviteValid(token, user.inviteToken, user.inviteExpiresAt)) {
    return NextResponse.json({ error: "This invite link is invalid or has expired." }, { status: 400 });
  }
  const passwordHash = await hashPassword(password);
  await db.update(users)
    .set({ name, passwordHash, status: "active", inviteToken: null, inviteExpiresAt: null })
    .where(and(eq(users.id, user.id), eq(users.inviteToken, token)));
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/api/invite/accept/route.ts
git commit -m "feat: accept-invite API sets password and activates user"
```

### Task 14: Invite accept page

**Files:**
- Create: `src/app/invite/accept/page.tsx`, `src/components/auth/AcceptInviteForm.tsx`

- [ ] **Step 1: Create `src/components/auth/AcceptInviteForm.tsx`**

```tsx
"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AcceptInviteForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const data = new FormData(e.currentTarget);
    const res = await fetch("/api/invite/accept", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        name: String(data.get("name")),
        password: String(data.get("password")),
      }),
    });
    setLoading(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(j.error || "Could not accept invite.");
      return;
    }
    router.push("/login");
  }

  if (!token) return <p className="text-sm text-red-600">Missing invite token.</p>;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Your name</Label>
        <Input id="name" name="name" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Choose a password (8+ chars)</Label>
        <Input id="password" name="password" type="password" minLength={8} required />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Saving..." : "Set password & continue"}
      </Button>
    </form>
  );
}
```

- [ ] **Step 2: Create `src/app/invite/accept/page.tsx`**

```tsx
import { Suspense } from "react";
import { AcceptInviteForm } from "@/components/auth/AcceptInviteForm";

export default function AcceptInvitePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-sm rounded-xl border bg-background p-8 shadow-sm">
        <h1 className="mb-1 text-xl font-semibold">Welcome</h1>
        <p className="mb-6 text-sm text-muted-foreground">Set your password to join Medical Practice CRM</p>
        <Suspense>
          <AcceptInviteForm />
        </Suspense>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/invite src/components/auth/AcceptInviteForm.tsx
git commit -m "feat: invite accept page to set password"
```

---

## Phase 5 — Users admin

### Task 15: Users API (list, invite, update)

**Files:**
- Create: `src/app/api/users/route.ts`, `src/app/api/users/[id]/route.ts`

- [ ] **Step 1: Create `src/app/api/users/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { generateInvite } from "@/lib/invite";

export async function GET() {
  try {
    await requireAdmin();
  } catch (r) { return r as Response; }
  const rows = await db.select({
    id: users.id, email: users.email, name: users.name,
    role: users.role, status: users.status, createdAt: users.createdAt,
  }).from(users).orderBy(desc(users.createdAt));
  return NextResponse.json(rows);
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
  } catch (r) { return r as Response; }
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const email = String(body.email || "").toLowerCase().trim();
  const role = body.role === "admin" ? "admin" : "staff";
  if (!email) return NextResponse.json({ error: "Email is required" }, { status: 400 });

  const [existing] = await db.select().from(users).where(eq(users.email, email));
  const { token, expiresAt } = generateInvite();

  if (existing) {
    if (existing.status === "active") {
      return NextResponse.json({ error: "A user with this email already exists." }, { status: 409 });
    }
    await db.update(users).set({ role, inviteToken: token, inviteExpiresAt: expiresAt }).where(eq(users.id, existing.id));
  } else {
    await db.insert(users).values({ email, role, status: "invited", inviteToken: token, inviteExpiresAt: expiresAt });
  }
  return NextResponse.json({ email, inviteToken: token }, { status: 201 });
}
```

- [ ] **Step 2: Create `src/app/api/users/[id]/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/session";
import { generateInvite } from "@/lib/invite";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let admin;
  try { admin = await requireAdmin(); } catch (r) { return r as Response; }
  const { id } = await params;
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  // action: "role" | "deactivate" | "reset"
  if (body.action === "role") {
    const role = body.role === "admin" ? "admin" : "staff";
    if (id === admin.id && role !== "admin") {
      return NextResponse.json({ error: "You cannot remove your own admin role." }, { status: 400 });
    }
    await db.update(users).set({ role }).where(eq(users.id, id));
    return NextResponse.json({ ok: true });
  }
  if (body.action === "deactivate") {
    if (id === admin.id) return NextResponse.json({ error: "You cannot deactivate yourself." }, { status: 400 });
    await db.update(users).set({ status: "invited", passwordHash: null }).where(eq(users.id, id));
    return NextResponse.json({ ok: true });
  }
  if (body.action === "reset") {
    const { token, expiresAt } = generateInvite();
    await db.update(users).set({ status: "invited", passwordHash: null, inviteToken: token, inviteExpiresAt: expiresAt }).where(eq(users.id, id));
    return NextResponse.json({ inviteToken: token });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
```

- [ ] **Step 3: Manual verification (via curl with a signed-in session cookie)**

After signing in in the browser, copy the `authjs.session-token` cookie and run:
```bash
curl -s http://localhost:3000/api/users -H "Cookie: authjs.session-token=PASTE" | head
```
Expected: JSON array including your admin user. (If you get 401, the cookie name may be `__Secure-authjs.session-token` in prod — locally it is `authjs.session-token`.)

- [ ] **Step 4: Commit**

```bash
git add src/app/api/users
git commit -m "feat: admin users API (list, invite, role/deactivate/reset)"
```

### Task 16: Users admin page + components

**Files:**
- Create: `src/app/users/page.tsx`, `src/components/users/UsersTable.tsx`, `src/components/users/InviteUserForm.tsx`

- [ ] **Step 1: Create `src/app/users/page.tsx`**

```tsx
import { redirect } from "next/navigation";
import { getActor } from "@/lib/session";
import { UsersTable } from "@/components/users/UsersTable";

export default async function UsersPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (actor.role !== "admin") redirect("/");
  return (
    <div className="p-6">
      <h1 className="mb-4 text-2xl font-semibold">Users</h1>
      <UsersTable />
    </div>
  );
}
```

- [ ] **Step 2: Create `src/components/users/InviteUserForm.tsx`**

```tsx
"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export function InviteUserForm({ onInvited }: { onInvited: () => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("staff");

  async function invite() {
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const j = await res.json();
    if (!res.ok) { toast.error(j.error || "Failed to invite"); return; }
    const link = `${window.location.origin}/invite/accept?token=${j.inviteToken}`;
    await navigator.clipboard.writeText(link).catch(() => {});
    toast.success("Invite created — link copied to clipboard");
    setEmail("");
    onInvited();
  }

  return (
    <div className="mb-6 flex flex-wrap items-end gap-2">
      <Input placeholder="email@clinic.com" value={email} onChange={(e) => setEmail(e.target.value)} className="max-w-xs" />
      <Select value={role} onValueChange={setRole}>
        <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="staff">Staff</SelectItem>
          <SelectItem value="admin">Admin</SelectItem>
        </SelectContent>
      </Select>
      <Button onClick={invite} disabled={!email}>Invite</Button>
    </div>
  );
}
```

- [ ] **Step 3: Create `src/components/users/UsersTable.tsx`**

```tsx
"use client";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { InviteUserForm } from "./InviteUserForm";
import { toast } from "sonner";
import type { User } from "@/types";

export function UsersTable() {
  const [rows, setRows] = useState<User[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/users");
    if (res.ok) setRows(await res.json());
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(id: string, body: object, successMsg: string) {
    const res = await fetch(`/api/users/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { toast.error(j.error || "Action failed"); return; }
    if (j.inviteToken) {
      const link = `${window.location.origin}/invite/accept?token=${j.inviteToken}`;
      await navigator.clipboard.writeText(link).catch(() => {});
      toast.success("Reset link copied to clipboard");
    } else {
      toast.success(successMsg);
    }
    load();
  }

  return (
    <div>
      <InviteUserForm onInvited={load} />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Email</TableHead><TableHead>Name</TableHead>
            <TableHead>Role</TableHead><TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((u) => (
            <TableRow key={u.id}>
              <TableCell>{u.email}</TableCell>
              <TableCell>{u.name || "—"}</TableCell>
              <TableCell>{u.role}</TableCell>
              <TableCell><Badge variant={u.status === "active" ? "default" : "secondary"}>{u.status}</Badge></TableCell>
              <TableCell className="space-x-2 text-right">
                <Button size="sm" variant="outline" onClick={() => act(u.id, { action: "role", role: u.role === "admin" ? "staff" : "admin" }, "Role updated")}>
                  Make {u.role === "admin" ? "staff" : "admin"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => act(u.id, { action: "reset" }, "Reset")}>Reset link</Button>
                <Button size="sm" variant="ghost" onClick={() => act(u.id, { action: "deactivate" }, "Deactivated")}>Deactivate</Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
```

- [ ] **Step 4: Manual verification**

`npm run dev`, sign in as admin, go to `/users`. Invite a test email; confirm a link is copied and a toast appears. Open the link in a private window, set a password, then sign in as that user.
Expected: full invite→accept→login round-trip works.

- [ ] **Step 5: Commit**

```bash
git add src/app/users src/components/users
git commit -m "feat: admin users page with invite/role/reset/deactivate"
```

---

## Phase 6 — Contacts API (async + authz)

### Task 17: Rewrite contacts list/create API

**Files:**
- Modify: `src/app/api/contacts/route.ts`

- [ ] **Step 1: Replace `src/app/api/contacts/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { requireUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  try { await requireUser(); } catch (r) { return r as Response; }
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search");
  const category = searchParams.get("category");
  const status = searchParams.get("status");
  const tag = searchParams.get("tag");

  const filters: SQL[] = [];
  if (search) {
    filters.push(
      or(
        ilike(contacts.name, `%${search}%`),
        ilike(contacts.email, `%${search}%`),
        ilike(contacts.organization, `%${search}%`),
      )!,
    );
  }
  if (category) filters.push(eq(contacts.category, category));
  if (status) filters.push(eq(contacts.status, status));

  const rows = await db.select().from(contacts)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(contacts.createdAt));

  const filtered = tag ? rows.filter((r) => r.tags.includes(tag)) : rows;
  return NextResponse.json(filtered);
}

export async function POST(request: NextRequest) {
  let actor;
  try { actor = await requireUser(); } catch (r) { return r as Response; }
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!body.name) return NextResponse.json({ error: "Name is required" }, { status: 400 });

  const now = new Date();
  const [result] = await db.insert(contacts).values({
    name: body.name,
    organization: body.organization || null,
    roleTitle: body.roleTitle || null,
    category: body.category || "vendor",
    email: body.email || null,
    phone: body.phone || null,
    status: body.status || "active",
    website: body.website || null,
    address: body.address || null,
    tags: Array.isArray(body.tags) ? body.tags : [],
    notes: body.notes || null,
    ownerId: actor.id,
    createdAt: now,
    updatedAt: now,
  }).returning();

  return NextResponse.json(result, { status: 201 });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/api/contacts/route.ts
git commit -m "feat: contacts list/create API (async, filters, ownership)"
```

### Task 18: Rewrite single-contact API with ownership enforcement

**Files:**
- Modify: `src/app/api/contacts/[id]/route.ts`

- [ ] **Step 1: Replace `src/app/api/contacts/[id]/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { contacts, activities } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { requireUser } from "@/lib/session";
import { canEditRecord } from "@/lib/permissions";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { await requireUser(); } catch (r) { return r as Response; }
  const { id } = await params;
  const [contact] = await db.select().from(contacts).where(eq(contacts.id, id));
  if (!contact) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const acts = await db.select().from(activities).where(eq(activities.contactId, id)).orderBy(desc(activities.createdAt));
  return NextResponse.json({ ...contact, activities: acts });
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let actor;
  try { actor = await requireUser(); } catch (r) { return r as Response; }
  const { id } = await params;
  const [existing] = await db.select().from(contacts).where(eq(contacts.id, id));
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canEditRecord(actor, existing.ownerId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }

  const [updated] = await db.update(contacts).set({
    name: body.name ?? existing.name,
    organization: body.organization ?? existing.organization,
    roleTitle: body.roleTitle ?? existing.roleTitle,
    category: body.category ?? existing.category,
    email: body.email ?? existing.email,
    phone: body.phone ?? existing.phone,
    status: body.status ?? existing.status,
    website: body.website ?? existing.website,
    address: body.address ?? existing.address,
    tags: Array.isArray(body.tags) ? body.tags : existing.tags,
    notes: body.notes ?? existing.notes,
    updatedAt: new Date(),
  }).where(eq(contacts.id, id)).returning();

  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let actor;
  try { actor = await requireUser(); } catch (r) { return r as Response; }
  const { id } = await params;
  const [existing] = await db.select().from(contacts).where(eq(contacts.id, id));
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canEditRecord(actor, existing.ownerId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await db.delete(activities).where(eq(activities.contactId, id));
  await db.delete(contacts).where(eq(contacts.id, id));
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 2: Commit**

```bash
git add "src/app/api/contacts/[id]/route.ts"
git commit -m "feat: single contact API with ownership enforcement"
```

---

## Phase 7 — Constants & contacts UI

### Task 19: Rewrite constants (English, clinic configs)

**Files:**
- Modify: `src/lib/constants.ts`

- [ ] **Step 1: Replace `src/lib/constants.ts`**

```ts
import type { ContactCategory, ContactStatus, ActivityType } from "@/types";

export const CATEGORY_CONFIG: Record<ContactCategory, { label: string; color: string; bgColor: string }> = {
  vendor:     { label: "Vendor / Supplier", color: "#2563eb", bgColor: "#eff6ff" },
  insurance:  { label: "Insurance",         color: "#7c3aed", bgColor: "#f5f3ff" },
  community:  { label: "Community Partner", color: "#16a34a", bgColor: "#f0fdf4" },
  government: { label: "Government / Regulatory", color: "#ea580c", bgColor: "#fff7ed" },
  media:      { label: "Media",             color: "#db2777", bgColor: "#fdf2f8" },
};

export const STATUS_CONFIG: Record<ContactStatus, { label: string; color: string; bgColor: string }> = {
  active:      { label: "Active",      color: "#16a34a", bgColor: "#f0fdf4" },
  inactive:    { label: "Inactive",    color: "#64748b", bgColor: "#f1f5f9" },
  prospective: { label: "Prospective", color: "#ea580c", bgColor: "#fff7ed" },
};

export const ACTIVITY_TYPE_CONFIG: Record<ActivityType, { label: string; icon: string }> = {
  call:    { label: "Call",    icon: "Phone" },
  email:   { label: "Email",   icon: "Mail" },
  meeting: { label: "Meeting", icon: "Users" },
  note:    { label: "Note",    icon: "FileText" },
  task:    { label: "Task",    icon: "Clock" },
};

export const CATEGORIES: ContactCategory[] = ["vendor", "insurance", "community", "government", "media"];
export const STATUSES: ContactStatus[] = ["active", "inactive", "prospective"];
export const ACTIVITY_TYPES: ActivityType[] = ["call", "email", "meeting", "note", "task"];

export function formatDate(date: Date | string | number): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(date));
}
```

Note: remove `formatCurrency` and any temperature/source exports. Fix downstream importers in the following tasks.

- [ ] **Step 2: Commit**

```bash
git add src/lib/constants.ts
git commit -m "feat: english clinic constants (categories/status/activity)"
```

### Task 20: Contact form

**Files:**
- Modify: `src/components/contacts/ContactForm.tsx`

- [ ] **Step 1: Rewrite the form fields**

Replace the form so its fields are: `name` (required), `organization`, `roleTitle`, `category` (Select from `CATEGORIES` using `CATEGORY_CONFIG[c].label`), `status` (Select from `STATUSES`), `email`, `phone`, `website`, `address`, `tags` (comma-separated text input parsed to `string[]`), `notes` (textarea). Remove `company`, `source`, `temperature`, `score`.

Use react-hook-form + zod with this schema:
```ts
const schema = z.object({
  name: z.string().min(1, "Name is required"),
  organization: z.string().optional(),
  roleTitle: z.string().optional(),
  category: z.enum(["vendor", "insurance", "community", "government", "media"]),
  status: z.enum(["active", "inactive", "prospective"]),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  website: z.string().optional(),
  address: z.string().optional(),
  tags: z.string().optional(), // comma-separated; split before POST
  notes: z.string().optional(),
});
```
On submit, transform `tags` via `value.split(",").map(t => t.trim()).filter(Boolean)` and POST/PUT to `/api/contacts` or `/api/contacts/[id]`. Keep the existing dialog/sheet wrapper and submit/cancel buttons; only the field set and labels change (all English).

- [ ] **Step 2: Manual verification**

`npm run dev`, create a contact via the form.
Expected: contact persists; appears via `GET /api/contacts`.

- [ ] **Step 3: Commit**

```bash
git add src/components/contacts/ContactForm.tsx
git commit -m "feat: clinic contact form (category/status/tags, english)"
```

### Task 21: Contacts table + filters

**Files:**
- Modify: `src/components/contacts/ContactsTable.tsx`

- [ ] **Step 1: Rewrite columns and filters**

Columns: Name, Organization, Role/Title, Category (badge via `CATEGORY_CONFIG`), Status (badge via `STATUS_CONFIG`), Email/Phone. Add filter controls above the table: a search input (binds `?search=`), a category `Select` (`?category=`), a status `Select` (`?status=`), and a tag text input (`?tag=`). Refetch `/api/contacts` with the query string on change. Remove temperature/source/score columns and the currency display. Keep row click → `/contacts/[id]`.

- [ ] **Step 2: Manual verification**

Open `/contacts`, confirm columns render and category/status/search filters change the result set.

- [ ] **Step 3: Commit**

```bash
git add src/components/contacts/ContactsTable.tsx
git commit -m "feat: contacts table with category/status/tag filters"
```

### Task 22: Contact detail

**Files:**
- Modify: `src/components/contacts/ContactDetail.tsx`, `src/app/contacts/[id]/page.tsx`

- [ ] **Step 1: Update detail rendering**

Show the new fields (organization, roleTitle, category badge, status badge, email, phone, website as a link, address, tags as badges, notes). Keep the activities list section (it already lists `activities`). Remove any deals section and temperature/score UI. Hide Edit/Delete buttons unless the viewer can edit — pass `canEdit` from the page: in `src/app/contacts/[id]/page.tsx`, compute `const actor = await getActor()` and `const canEdit = actor ? (actor.role === "admin" || actor.id === contact.ownerId) : false;` and pass it down.

- [ ] **Step 2: Manual verification**

Open a contact you own (edit/delete visible) and, signed in as a different staff user, open a contact you don't own (edit/delete hidden).

- [ ] **Step 3: Commit**

```bash
git add src/components/contacts/ContactDetail.tsx "src/app/contacts/[id]/page.tsx"
git commit -m "feat: contact detail with clinic fields and ownership-gated actions"
```

---

## Phase 8 — Activities

### Task 23: Activities API + form (remove deal link)

**Files:**
- Modify: `src/app/api/activities/route.ts`, `src/app/api/activities/[id]/route.ts`, `src/components/activities/ActivityForm.tsx`

- [ ] **Step 1: Rewrite `src/app/api/activities/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activities } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/session";

export async function GET(request: NextRequest) {
  try { await requireUser(); } catch (r) { return r as Response; }
  const { searchParams } = new URL(request.url);
  const contactId = searchParams.get("contactId");
  const rows = await db.select().from(activities)
    .where(contactId ? eq(activities.contactId, contactId) : undefined)
    .orderBy(desc(activities.createdAt));
  return NextResponse.json(rows);
}

export async function POST(request: NextRequest) {
  let actor;
  try { actor = await requireUser(); } catch (r) { return r as Response; }
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!body.contactId || !body.description || !body.type) {
    return NextResponse.json({ error: "type, description and contactId are required" }, { status: 400 });
  }
  const [result] = await db.insert(activities).values({
    type: body.type,
    description: body.description,
    contactId: body.contactId,
    ownerId: actor.id,
    scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : null,
    completedAt: body.completedAt ? new Date(body.completedAt) : null,
    createdAt: new Date(),
  }).returning();
  return NextResponse.json(result, { status: 201 });
}
```

- [ ] **Step 2: Rewrite `src/app/api/activities/[id]/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { activities } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/session";
import { canEditRecord } from "@/lib/permissions";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let actor;
  try { actor = await requireUser(); } catch (r) { return r as Response; }
  const { id } = await params;
  const [existing] = await db.select().from(activities).where(eq(activities.id, id));
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canEditRecord(actor, existing.ownerId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const [updated] = await db.update(activities).set({
    type: body.type ?? existing.type,
    description: body.description ?? existing.description,
    scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : existing.scheduledAt,
    completedAt: body.completedAt === null ? null : (body.completedAt ? new Date(body.completedAt) : existing.completedAt),
  }).where(eq(activities.id, id)).returning();
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let actor;
  try { actor = await requireUser(); } catch (r) { return r as Response; }
  const { id } = await params;
  const [existing] = await db.select().from(activities).where(eq(activities.id, id));
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!canEditRecord(actor, existing.ownerId)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await db.delete(activities).where(eq(activities.id, id));
  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 3: Update `ActivityForm.tsx`**

Remove the `dealId` field/select entirely. Use `ACTIVITY_TYPES` + `ACTIVITY_TYPE_CONFIG` for the type Select (English labels). Keep `contactId`, `type`, `description`, optional `scheduledAt`. POST to `/api/activities`.

- [ ] **Step 4: Manual verification**

Add an activity to a contact; confirm it appears in the contact detail timeline.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/activities src/components/activities/ActivityForm.tsx
git commit -m "feat: activities API/form without deal link (async, ownership)"
```

---

## Phase 9 — Dashboard

### Task 24: Clinic dashboard KPIs

**Files:**
- Modify: `src/app/page.tsx`, `src/components/dashboard/KPICards.tsx`, `src/components/dashboard/RecentActivity.tsx`, `src/components/dashboard/NotificationBanner.tsx`
- Delete: `src/components/dashboard/PipelineChart.tsx`

- [ ] **Step 1: Compute stats in `src/app/page.tsx` (server component)**

```tsx
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contacts, activities } from "@/db/schema";
import { getActor } from "@/lib/session";
import { KPICards } from "@/components/dashboard/KPICards";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { CATEGORIES } from "@/lib/constants";
import { gte } from "drizzle-orm";
import type { ContactCategory } from "@/types";

export default async function DashboardPage() {
  const actor = await getActor();
  if (!actor) redirect("/login");

  const allContacts = await db.select().from(contacts);
  const now = new Date();
  const upcoming = await db.select().from(activities).where(gte(activities.scheduledAt, now));

  const byCategory = Object.fromEntries(
    CATEGORIES.map((c) => [c, allContacts.filter((x) => x.category === c).length]),
  ) as Record<ContactCategory, number>;

  const stats = {
    totalContacts: allContacts.length,
    byCategory,
    upcomingFollowUps: upcoming.length,
    recentActivityCount: 0,
  };

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <KPICards stats={stats} />
      <RecentActivity />
    </div>
  );
}
```

- [ ] **Step 2: Rewrite `KPICards.tsx`**

Accept `{ stats: DashboardStats }`. Render cards: Total Contacts, Upcoming Follow-ups, and one card per category showing `CATEGORY_CONFIG[c].label` + count from `stats.byCategory[c]`. Remove pipeline value / conversion / won metrics and `formatCurrency`.

- [ ] **Step 3: Rewrite `RecentActivity.tsx`**

Fetch `/api/activities` (most recent 10), display type (via `ACTIVITY_TYPE_CONFIG`), description, and date (via `formatDate`). Remove deal references.

- [ ] **Step 4: Simplify or remove `NotificationBanner.tsx`**

If it references followups/deals, change it to fetch `/api/activities?` upcoming or remove its usage from the dashboard. Acceptable to render nothing if no upcoming follow-ups.

- [ ] **Step 5: Delete PipelineChart**

Run: `git rm src/components/dashboard/PipelineChart.tsx`

- [ ] **Step 6: Manual verification**

Open `/`: KPI cards show contact counts by category and follow-up count; recent activity lists entries.

- [ ] **Step 7: Commit**

```bash
git add src/app/page.tsx src/components/dashboard
git commit -m "feat: clinic dashboard KPIs (categories, follow-ups, activity)"
```

---

## Phase 10 — Remove sales features

### Task 25: Delete deals/pipeline code and routes

**Files:** (deletions)

- [ ] **Step 1: Remove pages, components, routes, libs**

Run:
```bash
git rm -r src/app/deals src/app/pipeline
git rm -r src/components/deals src/components/pipeline
git rm -r src/app/api/deals src/app/api/pipeline src/app/api/classify src/app/api/followups src/app/api/digest src/app/api/webhook
git rm src/lib/scoring.ts src/lib/claude.ts
```

- [ ] **Step 2: Remove sales slash-commands**

Run:
```bash
git rm .claude/commands/analyze-pipeline.md .claude/commands/add-lead.md .claude/commands/daily-briefing.md .claude/commands/connect.md .claude/commands/digest.md .claude/commands/setup.md .claude/commands/customize.md
```
(Keep `.claude/commands/import-contacts.md`; it will be updated in Task 27.)

- [ ] **Step 3: Full typecheck — must be clean now**

Run: `npx tsc --noEmit`
Expected: PASS with zero errors. If any remain, they are dangling imports of deleted modules — fix the importing file (usually a nav link or dashboard import).

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: remove deals/pipeline/scoring/AI sales features"
```

---

## Phase 11 — Branding, navigation, English shell

### Task 26: Layout, nav, header with user menu

**Files:**
- Modify: `src/app/layout.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/MobileNav.tsx`

- [ ] **Step 1: Update `src/app/layout.tsx`**

Set metadata title/description to "Medical Practice CRM". Wrap children in `SessionProvider` from `next-auth/react`:
```tsx
import { SessionProvider } from "next-auth/react";
// ...inside <body>:
// <SessionProvider>{children}</SessionProvider>
```
Keep existing theme provider and `<Toaster />`.

- [ ] **Step 2: Update navigation in `Sidebar.tsx` and `MobileNav.tsx`**

Nav items (English): Dashboard (`/`), Contacts (`/contacts`), Activities (`/activities`). Add **Users (`/users`)** visible only to admins — read role with `useSession()` and conditionally render. Remove Pipeline and Deals links. Replace the app name/logo text with "Medical Practice CRM".

- [ ] **Step 3: Add user menu + sign out to `Header.tsx`**

Use `useSession()` to show the signed-in user's name/email and a dropdown with a "Sign out" item calling `signOut({ callbackUrl: "/login" })` from `next-auth/react`. Convert any Spanish UI strings to English.

- [ ] **Step 4: Manual verification**

Confirm: brand reads "Medical Practice CRM"; nav shows only Dashboard/Contacts/Activities (+Users as admin); header shows your name and Sign out works (returns to `/login`).

- [ ] **Step 5: Commit**

```bash
git add src/app/layout.tsx src/components/layout
git commit -m "feat: rebrand to Medical Practice CRM, english nav, user menu"
```

### Task 27: English sweep + docs

**Files:**
- Modify: any remaining files with Spanish strings; `README.md`, `CLAUDE.md`, `.claude/commands/import-contacts.md`

- [ ] **Step 1: Find remaining Spanish strings**

Run: `grep -rniE "contacto|negocio|requerido|invalido|frio|tibio|caliente|etapa|seguimiento" src/ | grep -v node_modules`
Expected: a list. Translate each to English in place (component labels, error messages, empty states like `EmptyState.tsx`, `StatusBadge.tsx`).

- [ ] **Step 2: Rewrite `README.md` (English only)**

Replace with a concise English README: what it is (clinic relationship CRM), stack, env vars (`DATABASE_URL`, `AUTH_SECRET`), setup (`npm install`, set `.env.local`, `npm run db:migrate`, `npm run create-admin`, `npm run dev`), and deployment (Vercel + Neon). Remove the Spanish section and all sales/`/setup` references.

- [ ] **Step 3: Rewrite `CLAUDE.md`**

Update to reflect: Medical Practice CRM, Postgres/Neon, Auth.js invite-only auth, entities = users/contacts/activities, removed deals/pipeline, English UI, the real script list from Task 1. Remove Spanish, MCP/digest, and `/setup` content.

- [ ] **Step 4: Update `.claude/commands/import-contacts.md`**

Update field references to the new contact schema (organization/category/etc.) and English.

- [ ] **Step 5: Verify no Spanish remains in UI**

Re-run the grep from Step 1.
Expected: no matches in `src/`.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "docs+i18n: english sweep, rewrite README and CLAUDE.md"
```

---

## Phase 12 — Import / export

### Task 28: Update export and import for the new schema

**Files:**
- Modify: `src/app/api/export/route.ts`, `src/app/api/import/route.ts`

- [ ] **Step 1: Rewrite `src/app/api/export/route.ts`**

Require a user. Export contacts only as CSV with headers: `name,organization,roleTitle,category,email,phone,status,website,address,tags,notes`. Join `tags` with `;`. Make it `async` and `await` the query. Remove the `?type=deals` branch.

```ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import { contacts } from "@/db/schema";
import { requireUser } from "@/lib/session";

export async function GET() {
  try { await requireUser(); } catch (r) { return r as Response; }
  const rows = await db.select().from(contacts);
  const headers = ["name","organization","roleTitle","category","email","phone","status","website","address","tags","notes"];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [headers.join(",")];
  for (const r of rows) {
    lines.push([r.name,r.organization,r.roleTitle,r.category,r.email,r.phone,r.status,r.website,r.address,(r.tags||[]).join(";"),r.notes].map(esc).join(","));
  }
  return new NextResponse(lines.join("\n"), {
    headers: { "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="contacts.csv"' },
  });
}
```

- [ ] **Step 2: Rewrite `src/app/api/import/route.ts`**

Require a user; parse CSV rows into contacts assigning `ownerId = actor.id`, `category` defaulting to `vendor` if missing/invalid, `tags` split on `;`. `await` the inserts. Validate each row has a `name`; skip empty rows; return `{ imported: n }`.

- [ ] **Step 3: Manual verification**

Hit `/api/export` while signed in → downloads CSV with new headers. Import that CSV back → rows created.

- [ ] **Step 4: Commit**

```bash
git add src/app/api/export/route.ts src/app/api/import/route.ts
git commit -m "feat: csv import/export for clinic contact schema"
```

---

## Phase 13 — Verify & deploy

### Task 29: Full verification pass

- [ ] **Step 1: Run the test suite**

Run: `npm test`
Expected: all unit tests pass (password, invite, permissions).

- [ ] **Step 2: Typecheck + lint + build**

Run: `npx tsc --noEmit && npm run lint && npm run build`
Expected: no type errors, lint clean, production build succeeds.

- [ ] **Step 3: End-to-end manual smoke (dev)**

`npm run dev`, then verify in the browser:
1. Logged out → any page redirects to `/login`.
2. Admin login works.
3. Create/edit/delete a contact (each category); filters work.
4. Add an activity; it shows on contact + dashboard.
5. `/users`: invite a staff user, accept invite in a private window, sign in as staff.
6. As staff: can edit own contact, cannot see edit/delete on an admin-owned contact; `/users` redirects to `/`.
7. Sign out returns to `/login`.

- [ ] **Step 4: Commit any fixes**

```bash
git add -A
git commit -m "fix: address issues found in verification pass"
```

### Task 30: Deploy to Vercel + Neon

- [ ] **Step 1: Push the branch and open a PR (or push to main per your workflow)**

```bash
git push -u origin HEAD
```

- [ ] **Step 2: Provision Neon + connect to Vercel**

In Vercel: import the GitHub repo. Add the Neon integration (or add `DATABASE_URL` manually) and set env vars: `DATABASE_URL`, `AUTH_SECRET`. Set `AUTH_TRUST_HOST=true` if Auth.js requires it on Vercel.

- [ ] **Step 3: Run migrations against the production DB**

Locally, with `.env.local` pointing at the **production** Neon `DATABASE_URL` (or via a one-off):
```bash
npm run db:migrate
```
Expected: tables created in the production database.

- [ ] **Step 4: Create the production admin**

```bash
npm run create-admin -- --email=you@clinic.com --password='StrongPassword!' --name="Your Name"
```
(Run against the production `DATABASE_URL`.)

- [ ] **Step 5: Deploy and smoke test**

Trigger the Vercel deploy. Visit the deployed URL, sign in as the admin, invite a teammate, and confirm the invite link (now on the production domain) works end-to-end.

- [ ] **Step 6: Final commit/tag**

```bash
git commit --allow-empty -m "chore: production deploy of Medical Practice CRM"
git push
```

---

## Self-Review Notes (author)

- **Spec coverage:** English (T19,26,27) · Vercel+Neon (T1,3,30) · invite-only password auth (T5,6,8,11,13,14,15,16) · roles+ownership (T7,10,17,18,23) · clinic categories/fields (T2,4,19,20,21,22) · activities w/o deals (T23) · dashboard (T24) · remove deals/pipeline/AI (T25) · import/export (T28) · rename to Medical Practice CRM (T26,27). All spec sections mapped.
- **No external email** confirmed: invites/resets surface a copyable link only (T15,16).
- **Type consistency:** `Actor` (T7) used by `session.ts` (T10) and all authz routes; `DashboardStats` (T4) produced in T24 and consumed in KPICards; `canEditRecord`/`isAdmin` names consistent across tasks.
- **Async migration:** every rewritten route awaits queries; the sync `.all()/.get()/.run()` pattern is fully replaced.
