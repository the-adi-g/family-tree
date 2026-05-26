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
| 5     | Person + relationship CRUD                     | ⏳ next |
| 6     | Photo uploads via Vercel Blob                  | ⏳      |
| 7     | Person detail + add/edit flows                 | ⏳      |
| 8     | Search palette + people directory              | ⏳      |
| 9     | Graph view                                     | ⏳      |
| 10    | Compare two people                             | ⏳      |
| 11    | Admin pages                                    | ⏳      |
| 12    | Settings + first-login linking                 | ⏳      |
| 13    | Backup script                                  | ⏳      |
| 14    | E2E smoke tests + Vercel deploy                | ⏳      |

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

## Tech

Next.js 16 · Tailwind 4 · TypeScript · Drizzle ORM · Vercel Postgres ·
NextAuth v5 (magic-link via Resend) · Vercel Blob · React Flow + dagre ·
Vitest · Playwright.
