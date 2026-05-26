# The Family Archive

A private family tree web app — search-first, with a person-centered detail
view, a visual graph, and a full kinship calculator. Built with Next.js,
deployed on Vercel.

The full design is in
[`docs/superpowers/specs/2026-05-26-familytree-design.md`](docs/superpowers/specs/2026-05-26-familytree-design.md).
The phased implementation plan lives at
`~/.claude/plans/tingly-munching-flamingo.md`.

## Status

| Phase | Description | Status |
|-------|-------------|--------|
| 1     | Scaffolding + archival-editorial design system | ✅ done |
| 2     | DB schema + Drizzle migrations                 | ✅ done |
| 3     | Kinship engine (TDD, 24 tests pass)            | ✅ done |
| 4     | Auth + allowlist + roles + bootstrap           | ✅ done |
| 5     | Person + relationship CRUD (5 integration tests, incl. Aditya scenario) | ✅ done |
| 6     | Photo uploads via Vercel Blob                  | ✅ done |
| 7     | Person detail + add/edit flows                 | ✅ done |
| 8     | Search palette (Cmd+K) + people directory      | ✅ done |
| 9     | Graph view (React Flow + dagre)                | ✅ done |
| 10    | Compare two people                             | ✅ done |
| 11    | Admin pages (invitations + audit log + linking)| ✅ done |
| 12    | Settings + first-login linking                 | ✅ done |
| 13    | Backup script (DB + blobs → timestamped folder)| ✅ done |
| 14    | E2E smoke tests + Vercel deploy config         | ✅ done |

**Status:** all 14 phases complete. `pnpm build` is green, `pnpm test` is green (29 passing tests). What remains is provisioning the live services (Postgres, Resend, Vercel Blob) and deploying.

## Local development

```sh
pnpm install

cp .env.example .env.local
# In .env.local set at minimum:
#   DATABASE_URL     (Vercel Postgres / Neon dev branch)
#   AUTH_SECRET      (openssl rand -base64 32)
#   AUTH_RESEND_KEY  (https://resend.com)
#   AUTH_EMAIL_FROM  (a verified Resend sender)

pnpm db:generate        # generate migration SQL (already committed for the initial schema)
pnpm db:push            # apply schema to the DB
pnpm bootstrap          # seed the owner email + person (idempotent)

pnpm dev                # http://localhost:3000
pnpm test               # kinship + integration tests
pnpm exec tsc --noEmit  # typecheck
```

## Owner

The app is hard-coded with one permanent admin:

- **owner@example.com**

This email always passes the allowlist gate, even with an empty
`invited_emails` table. On first sign-in, a `persons` row for **Aditya Gupta
(DOB 2000-01-01)** is created and linked to the user account automatically.
You can also run `pnpm bootstrap` to seed it proactively.

## Contact

If there are any issues, or you (or a relative) needs access:
[owner@example.com](mailto:owner@example.com)

## Deploy to Vercel

1. Push this repo to GitHub.
2. In Vercel: **Add New → Project**, import the repo.
3. **Storage**: add a **Postgres** database (this auto-fills `DATABASE_URL`).
4. **Storage**: add a **Blob** store (auto-fills `BLOB_READ_WRITE_TOKEN`).
5. Add the remaining env vars from `.env.example`:
   - `AUTH_SECRET` — `openssl rand -base64 32`
   - `AUTH_RESEND_KEY` — from resend.com
   - `AUTH_EMAIL_FROM` — a verified Resend sender, e.g. `Family Archive <noreply@yourdomain.com>`
6. Deploy. The first build will fail to write to the empty DB — that's expected.
7. Run the schema push and bootstrap from your local machine (with the
   production `DATABASE_URL` exported):
   ```sh
   DATABASE_URL='<vercel postgres url>' pnpm db:push
   DATABASE_URL='<vercel postgres url>' pnpm bootstrap
   ```
8. Visit the deployed URL, sign in as **owner@example.com**, and
   start adding family.

## Tech

Next.js 16 · Tailwind 4 · TypeScript · Drizzle ORM · Vercel Postgres ·
NextAuth v5 (magic-link via Resend) · Vercel Blob · React Flow + dagre ·
Vitest · Playwright.
