# Deploying the new tree to production

A focused checklist to ship the family-chart rewrite (new tree library + search/filter + in-tree compare + searchable pickers) to your existing Vercel + Postgres deployment.

## What this release contains

- New family-chart-based tree (`FamilyChartCanvas`) replacing the old React Flow + dagre tree on `/` and `/tree`.
- Shift-click on the tree to compare any two people inline.
- Tree + people-page filter: free text (name / bio / occupation / birthplace), birth-year range, birthplace, occupation, status (living / deceased / placeholders / no-photo). URL-synced on the tree pages.
- Searchable person picker (`PersonCombobox`) on `/compare`, the add-person form, and the "link existing" form on a person's page.
- Server actions `removeParentChild` and `removePartnership` already block deletes that would orphan others; no change to that behavior, but the UI now surfaces the error.

**There is no DB schema change in this release** — only UI and client-side filter logic.

## Pre-flight (local)

Run these once before pushing. All must pass.

```sh
pnpm install            # picks up family-chart, removes @xyflow/react + dagre
pnpm exec tsc --noEmit  # typecheck
pnpm test               # vitest (29 tests)
pnpm build              # production build
```

If any step fails, fix locally and do not push.

## Smoke test locally before push

```sh
pnpm dev
```

Then sign in (Google or dev sign-in) and confirm in a browser:

1. **`/`** and **`/tree`** render the new family-chart tree. Pan/zoom works. Cards show photo + name + dates.
2. Click a card → tree recenters on that person.
3. Shift-click a second person → a banner shows the relationship label and path, with a "See full breakdown" link.
4. In the filter bar above the tree:
   - Type a keyword that exists in someone's bio (e.g. "finance") → only matching cards stay opaque; others dim.
   - Set "Born from / to" → only people with `dob` in range stay opaque.
   - Birthplace / occupation contain-match works.
   - Status toggle works.
5. **`/people`** has the same filter set; the row count narrows correctly.
6. **`/compare`**: both pickers are searchable, keyboard navigable (↑/↓/Enter, Esc).
7. Add-person flow: the "link to existing person" picker is searchable.
8. Person page "link existing" form: same.

## 1. Commit

This task lives on the same working tree as other in-progress polish work. Either:

**Option A — single bundled commit** (faster if you're shipping everything):

```sh
git add .
git commit -m "Replace React Flow tree with family-chart; add filter, in-tree compare, searchable pickers"
git push origin main
```

**Option B — task-scoped commit** (cleaner history; recommended):

```sh
git add \
  src/lib/tree/familyChartAdapter.ts \
  src/lib/filters/personFilter.ts \
  src/components/tree/FamilyChartCanvas.tsx \
  src/components/tree/TreeFilterBar.tsx \
  src/components/person/PersonCombobox.tsx \
  src/components/person/PeopleDirectory.tsx \
  src/components/person/AddPersonForm.tsx \
  src/components/person/LinkExistingForm.tsx \
  src/components/person/ComparePanel.tsx \
  src/app/'(app)'/tree/page.tsx \
  src/app/'(app)'/page.tsx \
  src/app/'(app)'/people/page.tsx \
  src/app/'(app)'/compare/page.tsx \
  src/app/'(app)'/person/new/page.tsx \
  src/app/globals.css \
  package.json pnpm-lock.yaml
git rm \
  src/components/tree/GraphCanvas.tsx \
  src/components/tree/PersonNode.tsx \
  src/components/tree/layout.ts
git commit -m "Replace React Flow tree with family-chart; add filter, in-tree compare, searchable pickers"
git push origin main
```

The pre-existing changes (theme provider removal, sidebar, auth config, etc.) stay uncommitted on disk for a follow-up commit.

## 2. Watch the Vercel build

Vercel auto-builds on push to `main`. Tail the build in the Vercel dashboard.

Expected: build completes, no new runtime errors, `/`, `/tree`, `/people`, `/compare` all listed as dynamic routes.

If it fails, the most likely culprit is an env var your local has that the build doesn't — none of this release adds new env vars, but check the deploy log for missing-module errors.

## 3. No database migration

The `drizzle/` folder is unchanged by this release. **Do not run `pnpm db:push` or `pnpm bootstrap` in prod for this deploy** — there is nothing to apply.

(There is an unpushed migration `drizzle/0001_auth_google.sql` from a prior task in the working tree. That is separate; only run it if you're shipping the auth changes alongside.)

## 4. Smoke the deploy

Hit the production URL and re-run the checklist from "Smoke test locally before push" steps 1–7 against prod. Pay extra attention to:

- The family-chart CSS loaded (cards should look styled, not bare).
- Pan/zoom responsive on a real-size family graph (not the 4-person seed).
- Shift-click works (no popup blocker or pointer-events issues from the parchment grain overlay).

## 5. Rollback if needed

If the new tree misbehaves in prod, redeploy the previous green build from Vercel's **Deployments → ⋯ → Promote to Production**. The release is a pure replace — there is no DB state to roll back, so a redeploy is sufficient.

## Notes for future work

- `family-chart` is MIT, vanilla JS; we mount it in a `useEffect` via dynamic import so SSR is unaffected.
- The orphan-guard on edge deletes is server-side in `src/lib/persons/actions.ts` (`removeParentChild`, `removePartnership`). If you want the "contact admin" copy elsewhere in the UI, catch `WOULD_ORPHAN` from the action result and render the explanatory message.
- Tree and people filters are URL-synced where the page is server-rendered (`/tree`, `/`). The `/people` directory keeps filter state client-side only — change to URL-sync there if you want shareable filtered views.
