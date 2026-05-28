# CLAUDE.md — Medical Practice CRM

> A multi-user relationship manager for a medical practice. It tracks the practice's
> external relationships — media, vendors, insurance, community partners, and
> government/regulatory contacts — plus the team's activities with them.
> **It does not store patient data.**

## What this app is

- **English UI**, web-deployed (Vercel + Supabase Postgres).
- **Multi-user, invite-only.** An admin invites teammates by generating a shareable
  link; the invitee sets their own password and signs in. There is no public sign-up
  and no external email service.
- **Roles:** `admin` (can manage the team) and `staff`. Every contact and activity has
  an owner; users can only edit records they own.

## Commands

```bash
npm run dev          # Dev server (http://localhost:3000)
npm run build        # Production build
npm start            # Production server
npm run lint         # ESLint
npm run test         # Vitest (run once)
npm run test:watch   # Vitest (watch mode)
npm run db:generate  # Generate SQL migration from schema changes
npm run db:migrate   # Apply migrations to the database
npm run db:push      # Push schema directly (dev convenience)
npm run create-admin # Create the first admin user (see below)
```

### Bootstrapping the first admin

There is no public sign-up. Create the first admin from the CLI, then sign in:

```bash
npm run create-admin -- --email=admin@practice.com --password=their-password --name="Their Name"
```

After that, the admin invites everyone else from the **Team** page in the app.

## Architecture

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS v4 ·
shadcn/ui · PostgreSQL (Supabase) + Drizzle ORM · Auth.js v5 (`next-auth@beta`).

**Alias:** `@/*` → `./src/*`

### Key directories

- `src/app/(app)/` — Authenticated pages (dashboard, contacts, activities, settings, team). Wrapped by the app shell layout (sidebar + header).
- `src/app/login/`, `src/app/invite/accept/` — Unauthenticated pages, rendered without the app shell.
- `src/app/api/` — Route handlers.
- `src/components/` — React components organized by feature.
- `src/db/` — Drizzle schema and Postgres client.
- `src/lib/` — Auth helpers (`session.ts`, `permissions.ts`, `password.ts`, `invite.ts`), `constants.ts`, utils.
- `src/types/` — TypeScript types for entities.
- `scripts/create-admin.ts` — First-admin bootstrap script.

### Data model

- **users** — id, email, name, role (`admin`/`staff`), passwordHash, status (`invited`/`active`), invite token + expiry.
- **contacts** — name, organization, roleTitle, category (`media`/`vendor`/`insurance`/`community`/`government`), email, phone, status (`active`/`inactive`/`prospective`), website, address, tags (text array), notes, ownerId.
- **activities** — type (`call`/`email`/`meeting`/`note`/`task`), description, contactId (cascade delete), ownerId, scheduledAt, completedAt.
- **crm_settings** — key/value.

### API routes

| Endpoint | Methods | Description |
|----------|---------|-------------|
| `/api/contacts` | GET, POST | List (search/filter) and create contacts |
| `/api/contacts/[id]` | GET, PUT, DELETE | Single contact (owner-only edits) |
| `/api/activities` | GET, POST | List and log activities |
| `/api/activities/[id]` | PUT, DELETE | Update/complete or delete an activity (owner-only) |
| `/api/users` | GET, POST | (admin) List users; create/re-invite a user and get an invite link |
| `/api/users/[id]` | PATCH, DELETE | (admin) Change role / remove a user |
| `/api/invite/accept` | POST | Set a password for a valid invite token |
| `/api/export` | GET | Export contacts as CSV |
| `/api/import` | POST | Bulk-import contacts |

## Auth model

- **Auth.js v5** Credentials provider, JWT sessions. Role and status are re-read from the
  DB per request so changes take effect immediately.
- Server helpers in `src/lib/session.ts`: `getActor()` (nullable), `requireUser()`
  (throws a 401 `Response`), `requireAdmin()` (throws 403). In route handlers, wrap these
  in `try/catch` and `return res as Response`.
- Ownership checks live in `src/lib/permissions.ts` (`canEditRecord`).
- Passwords hashed with bcryptjs (12 rounds). Invite tokens are single-use, 7-day,
  64-hex-char.

## Code conventions

- **UI language:** English.
- **Icons:** Lucide React only — no emoji.
- **Dates:** stored as Postgres `timestamp`; format with helpers in `constants.ts`.
- **Forms:** react-hook-form + zod.
- **Styling:** Tailwind CSS v4 (configured via CSS, no `tailwind.config.ts`).
- **Drizzle queries are async:** `await db.select()...`, destructure `[row]`, use `.returning()` on writes.

## Environment variables

- `DATABASE_URL` — Supabase/Postgres connection string. Use the transaction-mode pooler
  URL on Vercel; the client sets `{ prepare: false }` accordingly.
- `AUTH_SECRET` — session signing secret (`openssl rand -base64 32`).

See `.env.example`. Never commit `.env.local` or real secrets.

## Deployment

1. Create a Supabase project; copy the Postgres connection string.
2. Set `DATABASE_URL` and `AUTH_SECRET` locally, then run `npm run db:migrate`.
3. Deploy to Vercel; set the same env vars in the Vercel project settings.
4. Run `npm run create-admin` (locally, against the production `DATABASE_URL`) to create
   the first admin, then sign in and invite the team.
