# Family Tree — Design Spec

**Date:** 2026-05-26
**Author:** Aditya (with Claude)
**Status:** Approved, ready for implementation plan

## Goal

A private family tree web app for one extended family (200+ people, full ancestral depth). Search-first navigation with a person-centered detail view and a separate visual graph view. Computes any relationship between any two people. Access restricted to an invited allowlist.

## Scope

- ~200+ people, full ancestral depth, all branches (children, in-laws, distant cousins).
- Single deployment on Vercel, single tenant (one family).
- Desktop-primary; mobile usable for browsing only.
- No bulk import; data entered through the UI.

## Stack

- **Frontend & backend:** Next.js 15 (App Router, TypeScript), single project.
- **Styling:** Tailwind, with dark mode (system default + manual toggle).
- **DB:** Vercel Postgres, accessed via Drizzle ORM.
- **Auth:** NextAuth.js v5 (Auth.js), Email provider (magic links), Resend for delivery.
- **File storage:** Vercel Blob.
- **Graph visualization:** React Flow with dagre/elkjs auto-layout.
- **Testing:** Vitest (unit + integration), Playwright (smoke E2E).
- **Hosting:** Vercel.

## Architecture

Three layers, with a strict separation:

1. **`lib/db`** — Drizzle schema and DB query helpers.
2. **`lib/kinship`** — pure TypeScript over a `FamilyGraph` plain object. Zero React, zero DB dependencies. Independently unit-testable.
3. **`app/`** — Next.js routes, components, server actions.

**Kinship math runs client-side.** On page load, the entire graph (people + edges) is fetched as JSON once and cached. Relationship queries between any two people then run in pure TS in the browser — no DB round-trips. At ~200 nodes this is microseconds.

**Mutations go through server actions.** Every mutation re-checks auth and role on the server. The client UI hides admin controls for viewers but the server never trusts the client.

## Data Model

### `persons`

| column | type | notes |
|---|---|---|
| id | uuid | pk |
| display_name | text | denormalized for search |
| first_name | text | |
| last_name | text | current |
| maiden_name | text? | name at birth if different |
| nickname | text? | |
| gender | enum | `male` \| `female` \| `other` \| `unknown` |
| dob | date? | |
| dod | date? | null = alive |
| is_living | bool | source of truth; invariant: if `dod` is non-null, `is_living` must be false. `is_living=false` with null `dod` is allowed (known deceased, unknown date) |
| is_placeholder | bool | "grandma's first husband, name unknown" |
| photo_url | text? | Vercel Blob URL |
| birthplace | text? | optional field |
| occupation | text? | optional field |
| bio | text? | optional field |
| created_by | uuid | fk → users |
| created_at, updated_at | timestamp | |

### `parent_child`

Directed edges, child → parent. Two rows per child (one per parent), unless single-parent.

| column | type | notes |
|---|---|---|
| id | uuid | pk |
| child_id | uuid | fk → persons |
| parent_id | uuid | fk → persons |
| kind | enum | `biological` \| `adoptive` \| `step` |
| notes | text? | |
| created_at | timestamp | |

Unique on `(child_id, parent_id)`.

- Half-siblings emerge naturally (two children share one parent, not the other).
- Adoption: `kind='adoptive'`; a child can have both biological and adoptive parents (multiple rows).
- Step-parents are **derived** from partnerships, not stored as `kind='step'` rows (the enum value exists for forward-compatibility but is not used in v1).

### `partnerships`

Undirected edges between two romantically partnered people.

| column | type | notes |
|---|---|---|
| id | uuid | pk |
| person_a_id | uuid | fk → persons; sorted by id to canonicalize |
| person_b_id | uuid | fk → persons |
| kind | enum | `marriage` \| `partnership` |
| status | enum | `current` \| `former` \| `widowed` |
| start_date | date? | |
| end_date | date? | divorce, separation, or spouse's death |
| notes | text? | |

Unique on `(person_a_id, person_b_id)`.

- Same-sex couples: no husband/wife asymmetry.
- Multiple marriages: multiple rows per person.
- Deceased spouse: `status='widowed'` with end_date.

### `users` (extends NextAuth standard)

Standard NextAuth fields plus:

| column | type | notes |
|---|---|---|
| role | enum | `admin` \| `viewer`; default `viewer` |
| person_id | uuid? | fk → persons; "this account is this person in the tree" |

### `invited_emails`

| column | type | notes |
|---|---|---|
| email | text | pk |
| role | enum | `admin` \| `viewer` |
| invited_by | uuid | fk → users |
| invited_at | timestamp | |

### `audit_log`

| column | type | notes |
|---|---|---|
| id | uuid | pk |
| actor_user_id | uuid | fk → users |
| entity_type | text | `person`, `parent_child`, `partnership`, `invited_email`, etc. |
| entity_id | uuid | |
| action | enum | `create` \| `update` \| `delete` |
| diff | jsonb | before/after |
| at | timestamp | |

### Derived relationships (computed, not stored)

- Siblings: people sharing ≥1 parent.
- Half-siblings: sharing exactly 1 parent.
- Step-parents: your parent's current partner who isn't also your parent.
- Step-siblings: your step-parent's children from another partnership.
- In-laws: see kinship rules below.
- All "removed cousins" / "Nth great-grandparent": via graph traversal.

### Connectivity invariant

When the database is empty, the first person can be added with no required connection — they become the seed of the tree (intended to be the bootstrap admin's own node). Every subsequent person must be reachable through at least one edge to the existing graph. Enforced at the API layer when creating a person (must specify connection to an existing person). When the user adds someone as a sibling and no parent exists yet, the system creates a placeholder parent automatically.

Deleting an edge or person is rejected if it would orphan any other person.

## Kinship Calculation

Pure TypeScript in `lib/kinship/`. Builds adjacency maps (`parentsOf`, `childrenOf`, `partnersOf`) once when the graph loads. The main entry point is `relationship(graph, fromId, toId): Relationship`.

### Algorithm

1. **Direct lineage:** BFS upward from `from`. If `to` is encountered, return ancestor at distance `n` ("great^(n-2)-grandparent" etc.). Vice versa for descendants.
2. **Common ancestor (cousins):** BFS up from both nodes; intersect. For each common ancestor C: `distA = generations from→C`, `distB = generations to→C`. Cousin degree = `min(distA, distB) - 1`, removed = `|distA - distB|`. Pick the common ancestor minimizing `distA + distB`.
3. **In-laws:** if no blood path, check partnership-mediated paths.
4. **Step:** parent's current partner who isn't a parent.

Returns a structured object:

```ts
{
  kind: 'cousin' | 'ancestor' | 'descendant' | 'sibling' | 'partner' | 'in-law' | 'step' | 'unrelated',
  degree?: number,
  removed?: number,
  half?: boolean,
  adoptive?: boolean,
  viaSide?: 'maternal' | 'paternal' | 'mixed',
  label: string,
  path: string[],            // person ids along the resolved path
  alternatePaths?: ...[]     // closest first, others only if they exist
}
```

### Product rules

- **Adoption:** if biological and adoptive lineages diverge for the same pair, return both paths. Neither is privileged.
- **Half vs. full siblings:** the "half" qualifier propagates one generation (half-aunt, half-uncle, half-first-cousin), then drops.
- **Multiple paths via remarriage:** return the closest relationship as primary, with an "also related via..." note listing alternates.
- **In-laws:** the label "in-law" applies only to spouse's parents/siblings and your sibling's spouse. Further relationships are described via path ("your wife's grandmother"), not labeled "in-law."
- **Step relationships do not propagate.** "Step-mother's mother" is rendered as such, not "step-grandmother."

## UI / Screens

### Navigation

Global top bar with logo, Cmd+K search, user menu. Collapsible sidebar: Home, People (directory), Tree (graph), Compare, Admin (admin-only), Settings.

### Screens

**1. Login (`/login`)** — single email field. Magic link via Resend. Allowlist check happens *before* sending, but response is identical either way (no email enumeration).

**2. Home (`/`)** — defaults to person-centered view of the logged-in user's linked node. If no linked node, prompts to pick one. Embedded mini-graph showing user + 1 hop.

**3. Person detail (`/person/[id]`)** — stacked sections: Parents → Siblings → Partners (with status + dates) → Children → Bio. Each relative shown as a clickable card. "Relationship to me" computed live by kinship. Admin pencil icons open inline edge editors.

**4. Add person (`/person/new` or modal)** — two-step: pick existing person + relationship type, then fill fields. Photo optional. Connectivity enforced.

**5. Edit relationships (drawer from person detail)** — list of current edges with type, dates, status, remove. "+ Add relationship." Connectivity-violating removals rejected with a clear error.

**6. Search palette (Cmd+K)** — global. Type a name → autocomplete with photo thumbnail and live "relationship to me" chip.

**7. People directory (`/people`)** — alphabetical list. Columns: name, DOB/DOD, relationship to me, last edited. Filter chips: living/deceased, has photo, missing required info, placeholders.

**8. Tree graph (`/tree`)** — React Flow canvas, pannable/zoomable, dagre auto-layout. Focus-person picker, depth slider (default 3), toggles for partners/siblings, ancestors-only/descendants-only. Click a node opens a side panel with quick info; nodes are not separate pages. Edges: solid biological, dashed adoptive, double-line marriage, single-line partnership. Mini-map bottom-right. In-graph search highlights and pans to the result.

**9. Compare two people (`/compare`)** — two person-pickers, computed relationship, full path shown.

**10. Admin (`/admin`)** — invitations (add/revoke email + role), audit log (filter by actor/entity/action), account-to-node linking overview. Admin-only; viewers hitting this route get 404.

**11. Settings (`/settings`)** — name, link account to a person node, dark mode toggle.

### Cross-cutting UI

- **Keyboard shortcuts:** Cmd+K (search), J/K (walk parent/child in detail), E (edit, admin).
- **Connectivity invariant UI:** delete actions show what would be orphaned and refuse if it would.
- **Mobile:** detail view, search, directory responsive; admin/edit screens show "best on desktop" notice.

## Auth & Access Control

### Auth flow

- NextAuth.js v5 Email provider, magic links via Resend. No passwords.
- Allowlist (`invited_emails`) checked before sending the link. Response identical either way.
- 30-day sessions, stored in DB.

### Roles

- `admin` — full edit on everything in the tree, can invite/revoke users.
- `viewer` — read everything; no mutations.

### Enforcement (defense in depth)

- Middleware blocks unauthenticated traffic to all routes except `/login` and `/api/auth/*`.
- Admin routes server-side-check `session.user.role === 'admin'`; viewers get 404.
- Every server action and API route re-checks role.
- Reads are not gated by role within the tree (all auth'd users see all data).

### Bootstrap first admin

One-time script `scripts/bootstrap-admin.ts` reads `BOOTSTRAP_ADMIN_EMAIL` env var and inserts an admin row in `invited_emails`. Run once via Vercel envs and `pnpm bootstrap`. After that, invites flow through `/admin`.

### Invitations

- Admin adds email + role at `/admin` → row in `invited_emails` (optional: send a real notification email).
- Invitee enters email at `/login` → allowlist passes → magic link → signed in. NextAuth creates `users` row with role copied from `invited_emails`.
- Admin can revoke: removes from `invited_emails` and invalidates that user's active sessions.

### Account-to-node linking

On first login, user is prompted (skippable) to pick which person in the tree is them. Sets `users.person_id`. Used only for "relationship to me" rendering — no permission implications.

### Excluded from v1

- 2FA / TOTP — the allowlist + email control is the auth model.
- OAuth providers (Google/Apple) — not needed; magic-link works for any email.
- Rate limiting — closed allowlist makes this low priority.

## Photo Storage

- **Vercel Blob**, photo_url on `persons`.
- **Upload**: client → Vercel Blob directly via server-issued, scoped upload token. Server authn/authz before issuing the token.
- **Constraints**: 5 MB max per file; `image/jpeg`, `image/png`, `image/webp` only (no SVG, no HEIC); one photo per person.
- **Client-side compression** with `browser-image-compression` before upload (target ~500KB).
- **Display**: Next.js `<Image>` over the original Blob URL; Vercel handles responsive resizing + CDN cache.
- **Access**: v1 relies on unguessable Blob URLs + the fact that URLs only appear in authenticated pages. Allowlist is the real protection. We can add proxy-with-session-check later if needed.
- **Lifecycle**: replacing a photo deletes the old blob; deleting a person deletes their blob.

## Backups

- **DB**: Vercel Postgres point-in-time recovery, automatic.
- **Blobs**: monthly manual export via `scripts/export-blobs.ts` (downloads all blobs + dumps DB to a local folder).

## Testing

### Unit: kinship (TDD-strict)

In `lib/kinship/__tests__/`, fixtures encode synthetic family trees. At least these:

- `simpleTree` — direct ancestors/descendants/siblings.
- `halfSiblingTree` — shared parent only; assert `half: true`.
- `adoptiveTree` — both biological and adoptive parents; assert both paths.
- `remarriageTree` — step-siblings via partnership.
- `multipathTree` — two cousins married; closest path + alternates.
- `inLawTree` — spouse's parents/siblings labeled "in-law"; further relations described via path.
- `unknownPlaceholderTree` — relationships traverse a placeholder.
- `deepAncestorTree` — 6 generations up; "great-great-great-great-grandfather."
- `removedCousinTree` — 3rd cousin twice removed.

TDD discipline: expected label + path written first, implementation second.

### Integration: server actions / API

Against a real Postgres (Neon branch or local Docker):

- Auth gates: viewer mutation → 403.
- Allowlist: non-invited email → no magic link, no enumeration.
- Connectivity invariant: orphaning delete → rejected.
- Adding a person without a connection → rejected.

### E2E: smoke only

Playwright covers two flows:

- Login → home → search → person detail.
- Admin → add person → see them in directory and graph.

### Out of scope for testing

- Performance benchmarks (200 nodes is trivial).
- Visual regression / a11y audits (we use semantic HTML + keyboard nav; no pipeline).

## File Layout (sketch)

```
familytree/
├─ app/
│  ├─ (auth)/login/
│  ├─ (app)/
│  │  ├─ page.tsx                # Home
│  │  ├─ person/[id]/page.tsx
│  │  ├─ person/new/page.tsx
│  │  ├─ people/page.tsx
│  │  ├─ tree/page.tsx
│  │  ├─ compare/page.tsx
│  │  ├─ admin/page.tsx
│  │  └─ settings/page.tsx
│  └─ api/auth/[...nextauth]/
├─ components/                   # shared UI
├─ lib/
│  ├─ db/                        # Drizzle schema + queries
│  ├─ kinship/                   # pure functions + tests
│  ├─ auth/                      # NextAuth config + helpers
│  └─ blob/                      # photo upload helpers
├─ scripts/
│  ├─ bootstrap-admin.ts
│  └─ export-blobs.ts
├─ docs/superpowers/specs/
└─ tests/
   ├─ e2e/                       # Playwright
   └─ integration/               # server-action tests
```

## Open Questions Resolved During Design

- **Step-parents stored or derived?** Derived.
- **Multipath relationships?** Closest as primary, others as "also related via" note.
- **In-law propagation?** Only spouse's parents/siblings and sibling's spouse get "in-law" label.
- **Adoption vs. biological in kinship?** Show both paths when they differ.
- **Half-sibling qualifier propagation?** One generation (half-aunt/half-cousin), then drops.
- **Photo access control?** Unguessable URL for v1; revisit if abuse appears.
- **Visual graph?** Yes — `/tree` with React Flow + dagre.
- **Existing data import?** None; UI entry only.
- **Bonus features (timeline, memories, gallery, reminders)?** None in v1.

## Out of Scope (v1)

- Bulk CSV / GEDCOM import.
- Photo galleries (>1 photo per person).
- Timeline / "what was the family doing in X year" view.
- Memory feed.
- Birthday / anniversary reminders.
- 2FA, OAuth, rate limiting.
- Per-branch / per-node permissions.
- Real-time multi-admin collaboration.
- Mobile-optimized editing.
