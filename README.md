# Medical Practice CRM

A simple, private place for a medical practice to keep track of the people and
organizations it works with — and what your team has done with them.

It is **not** a patient system. It holds your *external* relationships:

- **Media** — reporters, local press, newsletters
- **Vendors / suppliers** — the companies you buy from
- **Insurance** — payer reps and contacts
- **Community partners** — schools, nonprofits, events
- **Government / regulatory** — agencies and officials

For each contact you can store their organization, role, email, phone, website,
address, tags, and notes — and log calls, emails, meetings, notes, and follow-up
tasks against them.

## Who can use it

The app is **invite-only**. Nobody can sign up on their own.

- An **admin** invites teammates by creating a link and sending it to them.
- The teammate opens the link, chooses a password, and signs in.
- There are two roles: **admin** (can manage the team) and **staff**.
- Everyone can see all contacts, but you can only edit the ones you added.

## Getting started

You'll do this part once, with a little help from a developer. After that, the
app just runs in your web browser.

1. **Create the database (Supabase).** Sign up at [supabase.com](https://supabase.com),
   create a project, and copy its connection string.
2. **Set two secrets.** Copy `.env.example` to `.env.local` and fill in:
   - `DATABASE_URL` — the Supabase connection string
   - `AUTH_SECRET` — run `openssl rand -base64 32` and paste the result
3. **Set up the tables:**
   ```bash
   npm install
   npm run db:migrate
   ```
4. **Create the first admin (you):**
   ```bash
   npm run create-admin -- --email=you@practice.com --password=choose-a-password --name="Your Name"
   ```
5. **Start it up:**
   ```bash
   npm run dev
   ```
   Then open <http://localhost:3000> and sign in.

Once you're signed in as admin, go to **Team** to invite the rest of your staff.

## Putting it online

To let your team use it from anywhere, deploy it to [Vercel](https://vercel.com):

1. Connect this project to Vercel.
2. In Vercel's settings, add the same `DATABASE_URL` and `AUTH_SECRET`.
3. Deploy. Your team visits the Vercel link and signs in.

## Everyday use

- **Dashboard** — a quick overview: how many contacts you have, how many are
  active or prospective, and open tasks.
- **Contacts** — add, search, and filter the organizations you work with.
- **Activity** — see what's been logged and what follow-ups are due.
- **Settings** — your account, and (for admins) a link to the Team page.

## For developers

Technical details — stack, data model, API routes, and conventions — live in
[`CLAUDE.md`](./CLAUDE.md).

Built with Next.js 16, React 19, TypeScript, Tailwind CSS v4, Drizzle ORM,
PostgreSQL (Supabase), and Auth.js. Licensed under MIT.
