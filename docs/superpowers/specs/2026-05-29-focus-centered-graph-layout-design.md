# Focus-Centered Graph Layout — Design

**Date:** 2026-05-29
**Status:** Approved (pending spec review)

## Problem

The family graph today uses a static, global layout. `layoutFamilyGraph` builds
GEDCOM-style union nodes, runs dagre top-to-bottom per connected component, and
tiles the components left-to-right starting at x=0. Every person's position is
fixed regardless of who is "focused." Selecting a person only pans the camera
(`setCenter`) and sets a relationship-compare anchor — it does not change the
layout.

The user wants the graph to **adapt to the selected person**: that person
becomes the visual center, with their family arranged around them (ancestors
above, descendants below, siblings/spouse beside), so the tree feels like it
emerges from whoever is in focus.

## Decisions (from brainstorming)

1. **Layout style:** Re-rooted *generational* tree — keep the existing clean
   top-down look, but make the selected person the centered anchor. NOT a
   radial/sunburst view.
2. **Unrelated people:** Keep everyone on screen always; unrelated branches
   (no blood or marriage path to the focus) are **dimmed and pushed to the
   edges** while the focus's component takes the center. No hiding, no toggle.
3. **Approach A** (center-on-focus re-tiling), chosen over a from-scratch spine
   layout (B) for lower risk and reuse of the trusted dagre layout.

## Key Insight

Within a single connected component, generational structure is **invariant**:
because edges run parent → union → child, dagre always places ancestors above
and descendants below *every* person consistently. The vertical generation gap
between two related people never changes with focus. Therefore re-rooting
generationally is primarily a **horizontal** problem (center the focus's
bloodline) plus **emphasis** (dim unrelated) plus **camera** (already handled).
The vertical tree the user likes stays intact.

## Approach A — Center-on-Focus Re-tiling

### `src/lib/tree/treeLayout.ts`

- Add an optional `focusId?: string` parameter to `layoutFamilyGraph`.
- Compute connected components exactly as today.
- Identify the **anchor component**: the component containing `focusId` (if
  `focusId` is absent or not found, fall back to current behavior — first
  component anchored at x=0, nothing flagged unrelated).
- Lay out every component with dagre as today (centers, then convert to
  top-left).
- **Horizontal placement:**
  - Anchor component: offset its x so the **focus person's center-x = 0**
    (canvas-space center). All other nodes in that component keep their dagre
    relative positions.
  - Remaining components: tile them alternately to the **left and right** of the
    anchor component's bounding box, each separated by `COMPONENT_GAP`. Order is
    not significant; alternating keeps the spread balanced. (Deterministic:
    iterate non-anchor components in their existing discovery order, assigning
    them right, left, right, left, … beyond the running right/left edges.)
- Add `unrelated: boolean` to `LayoutNode` (`true` for nodes NOT in the anchor
  component). When there is no focus, `unrelated` is `false` for all nodes.
- `width`/`height` of the returned `TreeLayout` are recomputed from the final
  min/max extents across all placed nodes (since x can now be negative).

> Note: vertical positions are unchanged from today (dagre per component, top
> aligned). Only horizontal offsets and the new `unrelated` flag are added.

### `src/components/tree/FamilyGraphCanvas.tsx`

- Introduce `const [focusId, setFocusId] = useState(initialFocusId)`.
- `const layout = useMemo(() => layoutFamilyGraph(graph, focusId), [graph, focusId])`.
- Node mapping: set `data.dim = (existing filter dim) || node.unrelated`. The
  existing `visibleIds` filter dimming is OR-combined with `unrelated` so both
  reasons to fade compose.
- **Plain card click** (the existing `onNodeClick` "plain click" branch):
  - `setFocusId(id)` — re-roots the layout.
  - Keep existing `setCompareA(id)` and `setCompare(null)`.
  - Camera centering on the clicked person stays; because re-rooting puts the
    focus at x≈0, the `centers` map is recomputed from the new layout, so we
    center on the focus's new coordinates. (Centering reads from `centers`,
    which is derived from `layout`, so it stays correct.)
- **Initial focus** and the **`initialFocusId` change effect** continue to work;
  when `initialFocusId` changes (e.g. after adding a person and navigating to
  `/?focus=<id>`), also `setFocusId(initialFocusId)` so the layout re-roots, not
  just the camera.
- **Reshuffle animation:** add a CSS transition on the React Flow node wrapper so
  position changes glide. Scope it to this canvas (e.g. a class on the wrapper
  or a targeted selector like `.ft-graph .react-flow__node { transition:
  transform 400ms ease; }`). Verify dragging is already disabled
  (`nodesDraggable={false}`) so the transition never fights user drags.

### Camera / viewport

Unchanged mechanism. With the focus at x≈0 and unrelated components pushed far
to the sides, those branches naturally fall off-screen at the focus zoom while
remaining reachable by panning — satisfying "keep but dim + push aside."

### No server/data changes

Pure client-side layout. No DB, schema, server-action, or API changes.

## Testing

`src/lib/tree/__tests__/treeLayout.test.ts` — add cases:

1. **No focus → unchanged behavior:** calling `layoutFamilyGraph(graph)` (no
   focusId) produces the same anchor-at-origin tiling as today and all nodes
   have `unrelated === false`.
2. **Focus centers the person:** with a `focusId`, that person's center-x is
   ~0 (within rounding).
3. **Unrelated flag:** nodes in the focus's component have `unrelated === false`;
   nodes in other components have `unrelated === true`.
4. **Unrelated pushed aside:** at least one unrelated component lies entirely to
   the left (max-x < anchor min-x) and, when ≥2 unrelated components exist,
   another lies entirely to the right (min-x > anchor max-x).
5. **Unknown focusId:** falls back to no-focus behavior without throwing.

Manual verification: run the app, click several people across different
branches, confirm the tree reshuffles smoothly, the clicked person centers,
their relatives surround them, and unrelated families dim and slide aside.

## Out of Scope (YAGNI)

- Radial/sunburst layout (explicitly rejected).
- A straight-spine custom layout (Approach B) — only if A doesn't feel centered
  enough after we see it.
- Hiding unrelated people or a focus-mode toggle (rejected).
- Persisting focus to the URL beyond the existing `?focus=` behavior.
