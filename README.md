# Khaandaan

A private family-tree web app — search-first, with a person-centered detail
view, an interactive graph, and a kinship calculator. Built with Next.js 16,
Drizzle + Postgres, and NextAuth.

The home page renders the **entire** family graph at once — every relative
(aunts, uncles, cousins, and disconnected people included) laid out in
generation rows. It opens centered on **you**; click any card to recenter, pan
and zoom freely. Open a person to add a parent, child, spouse, or sibling, or to
edit/delete. People in the tree do **not** need their own accounts; any
signed-in user can add and edit records for many.

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind 4 · Drizzle ORM · Postgres ·
NextAuth v5 (Google OAuth + dev Credentials) · Vercel Blob (photos) ·
React Flow + dagre · Vitest · Playwright.

## Access model

**Who can do what.** Every signed-in user can browse the tree *and* add, edit,
and delete people and relationships. The **admin** role is just the owner — it
unlocks only access management (invitations, approving/denying requests, role
changes) under **Admin**, plus per-user settings under **Settings** (which is
available to everyone for linking "you are…" to a person).

**Who can sign in:**

1. **Owner.** Whoever `OWNER_EMAIL` (or `BOOTSTRAP_ADMIN_EMAIL`) names in the
   environment. Always admin, always allowed, automatically linked to the
   owner's node. Not in the repo.
2. **Allowlist.** `invited_emails` table. Anyone on the list can sign in with
   Google at the role specified.
3. **Pending requests.** Anyone who tries Google sign-in *not* on the
   allowlist is recorded in `access_requests`. The owner sees them in
   **Admin → Pending** with their Google profile and one-click approves
   (or denies).

This means: **the URL is not the secret.** Only people you've added (or
explicitly approved) can sign in.

## Local development

### 1. Start Postgres in Docker

```sh
docker run --name khaandaan-pg \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  -d postgres:16
```

(Subsequent sessions: `docker start khaandaan-pg`.)

### 2. Install + env

```sh
pnpm install
cp .env.example .env.local
```

`.env.local` ships with working defaults for the DB and the dev sign-in
flow. To test the **real Google flow locally**, fill in `AUTH_GOOGLE_ID` /
`AUTH_GOOGLE_SECRET` (see "Create a Google OAuth client" below) and add
`http://localhost:3000/api/auth/callback/google` to the client's authorized
redirect URIs.

### 3. Schema + seed

```sh
pnpm db:push        # apply schema to local Postgres
pnpm bootstrap      # seed admin + the 4 hard-coded family members
```

### 4. Run

```sh
pnpm dev            # http://localhost:3000
```

On `/login`:
- **Sign in with Google** — uses Google OAuth (needs the env vars).
- **Dev sign-in (local only)** — type any email, no password. Visible only
  when `NODE_ENV !== "production"`. The same allowlist gate applies: as
  Aditya you're in immediately; any other email lands in **Admin → Pending**.

### 5. Tests + typecheck

```sh
pnpm test                # vitest (kinship + integration)
pnpm exec tsc --noEmit   # typecheck
pnpm test:e2e            # playwright smoke (needs dev server)
```

## Create a Google OAuth client

1. Open [Google Cloud Console](https://console.cloud.google.com/) → create
   (or pick) a project.
2. **APIs & Services → OAuth consent screen** → External → fill the basics
   (app name "Khaandaan", support email = your email).
3. **APIs & Services → Credentials → Create credentials → OAuth client ID** →
   Application type *Web application*.
4. **Authorized redirect URIs:** add both of these:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://<your-vercel-domain>/api/auth/callback/google`
5. Copy **Client ID** and **Client secret** into `AUTH_GOOGLE_ID` /
   `AUTH_GOOGLE_SECRET`.

## Production deployment (Vercel)

### 1. Push to GitHub + import in Vercel

**Add New → Project**, import the repo.

### 2. Provision Postgres + Blob

- **Storage → Add → Postgres** → auto-injects `DATABASE_URL`.
- **Storage → Add → Blob** → auto-injects `BLOB_READ_WRITE_TOKEN`.

### 3. Set env vars (all environments)

| key                     | value                                                |
| ----------------------- | ---------------------------------------------------- |
| `AUTH_SECRET`           | `openssl rand -base64 32` (different from dev)       |
| `AUTH_GOOGLE_ID`        | Google OAuth client ID                               |
| `AUTH_GOOGLE_SECRET`    | Google OAuth client secret                           |
| `BOOTSTRAP_ADMIN_EMAIL` | the owner's Google account email                     |
| `OWNER_DOB`             | optional, `YYYY-MM-DD`, seeds the owner's birth date |

### 4. First deploy + bootstrap

```sh
vercel env pull .env.production.local
DATABASE_URL='<from .env.production.local>' pnpm db:push
DATABASE_URL='<from .env.production.local>' pnpm bootstrap
```

### 5. Sign in

Visit the deploy URL → **Sign in with Google** → as the `BOOTSTRAP_ADMIN_EMAIL`
account you're in immediately. From **Admin → Invitations** pre-invite known
relatives; anyone else who signs in lands in **Admin → Pending** for your
review.

## Contact

Through the contact form at [adityagupta.vercel.app](https://adityagupta.vercel.app/#contact).
