# Medical Practice CRM — Design Spec

**Date:** 2026-05-28
**Status:** Approved (pending written-spec review)

## Summary

Adapt the existing open-source **Auto-CRM** (a local, single-user, Spanish-language
sales CRM) into **Medical Practice CRM**: an English-language, web-deployed,
multi-user relationship manager for a medical clinic. It tracks external
relationships — vendors/suppliers, insurance contacts, community partners,
government/regulatory contacts, and media — **not patient data**. The sales
concepts (deals, pipeline/kanban, lead scoring, AI lead classification) are
removed.

## Goals

- Rebrand to **Medical Practice CRM**, English-only UI.
- Web deployment on **Vercel** with a hosted **Neon Postgres** database.
- **Multi-user** with **invite-only, password-based** authentication (no Microsoft 365 for v1).
- **Roles** (admin / staff) and **record ownership**.
- A clean contact directory organized by category, plus an activity/notes log.

## Non-Goals (v1)

- Microsoft 365 / Entra SSO (deferred; Auth.js makes it addable later).
- Patient data of any kind.
- Deals / sales pipeline / kanban / lead scoring / AI lead classification.
- Email-sending infrastructure (digest emails, magic links).
- Password "forgot password" self-service via email (admins generate reset links instead).

## Stack

- **Keep:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS v4,
  shadcn/ui, Drizzle ORM, react-hook-form + zod, date-fns, lucide-react.
- **Change:**
  - SQLite (`better-sqlite3`, local file) → **Neon Postgres**; Drizzle schema moves
    from `drizzle-orm/sqlite-core` to `drizzle-orm/pg-core`.
  - Add **Auth.js v5 (NextAuth)** with the **Credentials** provider.
  - Add **bcrypt** for password hashing.
- **Remove:** `better-sqlite3`, local DB file logic, `@anthropic-ai/sdk` usage for lead
  classification, scoring logic, deals/pipeline/kanban code, Spanish UI strings.
- **Deploy:** Vercel. Database: Neon Postgres (native Vercel integration).

## Data Model (Postgres / Drizzle pg-core)

### users
| field | type | notes |
|-------|------|-------|
| id | text (uuid) PK | |
| email | text, unique, not null | login identity |
| name | text | set when invite accepted |
| role | text, not null, default `staff` | `admin` \| `staff` |
| passwordHash | text, nullable | null until invite accepted |
| status | text, not null, default `invited` | `invited` \| `active` |
| inviteToken | text, nullable | random, single-use |
| inviteExpiresAt | timestamp, nullable | |
| createdAt | timestamp, not null | |

### contacts
| field | type | notes |
|-------|------|-------|
| id | text (uuid) PK | |
| name | text, not null | contact person |
| organization | text | company / org |
| roleTitle | text | e.g. "Account Rep" |
| category | text, not null | `media` \| `vendor` \| `insurance` \| `community` \| `government` |
| email | text | |
| phone | text | |
| status | text, not null, default `active` | `active` \| `inactive` \| `prospective` |
| website | text | |
| address | text | |
| tags | text[] | free-form labels |
| notes | text | |
| ownerId | text, not null → users.id | record owner |
| createdAt | timestamp, not null | |
| updatedAt | timestamp, not null | |

### activities
| field | type | notes |
|-------|------|-------|
| id | text (uuid) PK | |
| type | text, not null | `call` \| `email` \| `meeting` \| `note` \| `task` |
| description | text, not null | |
| contactId | text, not null → contacts.id | |
| ownerId | text, not null → users.id | |
| scheduledAt | timestamp, nullable | drives follow-up views |
| completedAt | timestamp, nullable | |
| createdAt | timestamp, not null | |

### crmSettings
Key/value table, kept for app configuration.

### Dropped tables
`deals`, `pipeline_stages`.

## Authentication & Authorization

### Provider
- Auth.js v5 **Credentials** provider: email + password.
- Passwords hashed with **bcrypt**. Cookies httpOnly + secure.
- **Sessions: JWT.** The session callback re-reads the user's `role` and `status`
  from the DB on each request, so role changes / deactivation take effect on the
  next request without forcing re-login.

### Invite flow (invite-only)
1. Admin opens `/users`, enters an email + role.
2. App creates a `users` row with `status='invited'`, a random single-use
   `inviteToken`, and `inviteExpiresAt`.
3. Admin copies the generated link `/invite/accept?token=…` and shares it manually
   (Teams, email, etc.). No email service required.
4. Invitee opens the link, sets their **name + password**. On submit: `passwordHash`
   set, `status='active'`, token + expiry cleared.
5. Invitee can now sign in at `/login`.

### Bootstrap (first admin)
- A one-time CLI script: `npm run create-admin` (interactive or
  `--email --password`), creating the initial `admin` user directly. Run once after
  the database is provisioned. All subsequent accounts come through invites.

### Password reset
- No self-service email reset in v1. An admin generates a new set-password link for
  a user (reuses the invite token mechanism).

### Roles & permissions (enforced server-side in API routes, not only UI)
- **staff:** view all contacts/activities; create new records; edit/delete **only
  records they own** (`ownerId === user.id`).
- **admin:** full CRUD on all contacts/activities; reassign ownership; manage users
  (invite, change role, deactivate, generate reset link).
- **Middleware** protects all routes except `/login`, `/invite/accept`, and
  `/api/auth/*`. Unauthenticated requests redirect to `/login`.

## Pages & UI

- **`/login`** — email + password sign-in.
- **`/invite/accept`** — token-validated set-password page.
- **Dashboard (`/`)** — KPIs reworked: contact counts by category, recent activity,
  upcoming follow-ups (from activity `scheduledAt`).
- **Contacts (`/contacts`, `/contacts/[id]`)** — list + detail + create/edit form.
  Filters for **category**, **status**, and **tags**; columns show
  organization / role / category / status. Ownership shown; edit/delete gated by
  permissions.
- **Activities (`/activities`)** — interaction/notes log + follow-ups; linked to a
  contact (no deal link).
- **Users (`/users`)** — admin-only: list users, invite, change role, deactivate,
  copy invite/reset link.
- **Header** — shows signed-in user + sign-out.
- **Removed pages/components:** pipeline/kanban, deals (`/deals`, `/pipeline`,
  `DealForm`, `KanbanBoard`, `DealCard`, `KanbanColumn`, `PipelineChart`).
- **Language:** English only. Collapse the bilingual `t = { en, es }` pattern to
  English strings; remove Spanish copy throughout (UI, README, CLAUDE.md).

## API Routes

| Endpoint | Methods | Notes |
|----------|---------|-------|
| `/api/auth/*` | — | Auth.js handlers |
| `/api/contacts` | GET, POST | list (search/filter by category/status/tag), create |
| `/api/contacts/[id]` | GET, PUT, DELETE | ownership/role enforced |
| `/api/activities` | GET, POST | list, create |
| `/api/activities/[id]` | PUT, DELETE | complete/edit/delete, ownership enforced |
| `/api/users` | GET, POST | admin: list users, create invite |
| `/api/users/[id]` | PUT, DELETE | admin: change role, deactivate, regenerate link |
| `/api/export` | GET | export contacts as CSV |
| `/api/import` | POST | bulk import contacts |

**Removed routes:** `/api/deals`, `/api/deals/[id]`, `/api/pipeline`,
`/api/classify`, `/api/followups` (folded into activities), `/api/digest`,
`/api/webhook`.

## Environment Variables

- `DATABASE_URL` — Neon Postgres connection string.
- `AUTH_SECRET` — Auth.js session secret.

(No Microsoft/Azure variables in v1.)

## Deployment

1. Provision Neon Postgres; set `DATABASE_URL` in Vercel.
2. Generate `AUTH_SECRET`; set in Vercel.
3. Run Drizzle migrations against Neon.
4. Run `npm run create-admin` once to create the first admin.
5. Deploy to Vercel; admin signs in and invites the rest of the team.

## Risks / Notes

- Credentials auth requires careful server-side handling (hashing, single-use
  expiring tokens, generic login errors to avoid user enumeration).
- Switching `sqlite-core` → `pg-core` touches every Drizzle type and the DB client;
  the seed script and any raw timestamp handling must be updated.
- Vercel's filesystem is ephemeral — no local file writes; all persistence via Neon.
