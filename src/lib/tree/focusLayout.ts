import { indexGraph } from "@/lib/kinship";
import { CARD_W, CARD_H } from "./cardDimensions";
import type { LayoutNode } from "./treeLayout";

/**
 * Focus-rooted layout for a single connected component.
 *
 * dagre lays out the whole graph by repeatedly *re-centering* each node over
 * its own subtree, so a parent with many siblings drifts to the middle of that
 * sibling block — far from the focused person. This layout instead places nodes
 * greedily in breadth-first order from the focus: the focus takes column 0, and
 * each relative is placed in the nearest free column to whoever introduced them.
 * Closer kin are placed first and claim central columns; they are never moved
 * again when their wider extended family appears. The result is concentric
 * "rings" of relatedness around the focus, with immediate family adjacent and
 * no two cards overlapping (columns are reserved per generation row).
 */

const COL_W = CARD_W + 60; // horizontal pitch between adjacent cards
const ROW_H = CARD_H + 96; // vertical pitch between generations

type GraphIndex = ReturnType<typeof indexGraph>;

interface UnionEntry {
  parents: string[];
  children: string[];
}

export interface FocusLayoutArgs {
  /** Person ids in the focus's component. */
  personIds: string[];
  /** Union node ids in the component, e.g. "u:a+b". */
  unionIds: string[];
  /** Union members keyed by full union id ("u:" + sorted-parents). */
  unionById: Map<string, UnionEntry>;
  focusId: string;
  idx: GraphIndex;
}

/**
 * Returns positioned person + union nodes in local coordinates, with the focus
 * person centered on x = 0. `unrelated` is always false (this is the focus's
 * own component); the caller flags other components.
 */
export function layoutFocusRooted({
  personIds,
  unionIds,
  unionById,
  focusId,
  idx,
}: FocusLayoutArgs): LayoutNode[] {
  const members = new Set(personIds);

  // Neighbours of a person within this component: parents, children, partners.
  const neighbours = (id: string): string[] => [
    ...(idx.parentsOf.get(id) ?? []),
    ...(idx.childrenOf.get(id) ?? []),
    ...(idx.partnersOf.get(id) ?? []),
  ]
    .map((p) => p.id)
    .filter((p) => members.has(p));

  // 1. Generation of each person relative to the focus (focus = 0, ancestors
    // negative, descendants positive), via BFS over parent/child/partner edges.
  const gen = new Map<string, number>([[focusId, 0]]);
  const genQueue = [focusId];
  while (genQueue.length) {
    const cur = genQueue.shift()!;
    const g = gen.get(cur)!;
    for (const p of idx.parentsOf.get(cur) ?? []) {
      if (members.has(p.id) && !gen.has(p.id)) {
        gen.set(p.id, g - 1);
        genQueue.push(p.id);
      }
    }
    for (const c of idx.childrenOf.get(cur) ?? []) {
      if (members.has(c.id) && !gen.has(c.id)) {
        gen.set(c.id, g + 1);
        genQueue.push(c.id);
      }
    }
    for (const s of idx.partnersOf.get(cur) ?? []) {
      if (members.has(s.id) && !gen.has(s.id)) {
        gen.set(s.id, g);
        genQueue.push(s.id);
      }
    }
  }

  // 2. Assign a column to each person, BFS-ordered from the focus. Couples are
  // placed as one adjacent block so spouses always sit together, and a block is
  // reserved as close as possible to its family — never bumped across to the
  // other side — so each lineage stays clustered (e.g. the paternal
  // grandparents group together, apart from the maternal pair).
  const col = new Map<string, number>();
  const occupied = new Map<number, Set<number>>(); // generation -> taken columns

  const isFree = (g: number, c: number) => !occupied.get(g)?.has(c);
  const take = (g: number, c: number) => {
    let s = occupied.get(g);
    if (!s) {
      s = new Set();
      occupied.set(g, s);
    }
    s.add(c);
  };

  // Reserve `n` consecutive columns in generation `g` whose block is centred as
  // close as possible to `preferred`, searching outward symmetrically.
  const reserveRun = (g: number, preferred: number, n: number): number => {
    const targetLeft = Math.round(preferred - (n - 1) / 2);
    const fits = (s: number) => {
      for (let k = 0; k < n; k++) if (!isFree(g, s + k)) return false;
      return true;
    };
    for (let d = 0; ; d++) {
      for (const s of d === 0 ? [targetLeft] : [targetLeft - d, targetLeft + d]) {
        if (fits(s)) {
          for (let k = 0; k < n; k++) take(g, s + k);
          return s;
        }
      }
    }
  };

  // The block sharing a column run with `id`: the person plus any same-
  // generation partners still awaiting placement (a couple, occasionally more).
  const coupleBlock = (id: string, placed: Set<string>): string[] => {
    const g = gen.get(id)!;
    const mates = (idx.partnersOf.get(id) ?? [])
      .map((p) => p.id)
      .filter((p) => members.has(p) && !placed.has(p) && gen.get(p) === g);
    return [id, ...mates];
  };

  take(0, 0);
  col.set(focusId, 0);
  const placeQueue = [focusId];
  const placed = new Set([focusId]);
  while (placeQueue.length) {
    const cur = placeQueue.shift()!;
    for (const nb of neighbours(cur)) {
      if (placed.has(nb)) continue;
      const block = coupleBlock(nb, placed);
      block.forEach((b) => placed.add(b));
      // Preferred column = average of the block members' already-placed
      // neighbours, so a child sits between its parents, a couple over their
      // shared children, etc.
      const placedCols = block
        .flatMap((b) => neighbours(b))
        .filter((x) => col.has(x) && !block.includes(x))
        .map((x) => col.get(x)!);
      const preferred = placedCols.length
        ? placedCols.reduce((a, b) => a + b, 0) / placedCols.length
        : 0;
      const left = reserveRun(gen.get(nb)!, preferred, block.length);
      block.forEach((b, i) => {
        col.set(b, left + i);
        placeQueue.push(b);
      });
    }
  }

  // Any person not reached (shouldn't happen in a connected component) gets a
  // far-off column so it stays visible without overlapping.
  let overflow = 1000;
  for (const id of personIds) {
    if (!col.has(id)) {
      col.set(id, overflow++);
      gen.set(id, gen.get(id) ?? 0);
    }
  }

  const nodes: LayoutNode[] = [];

  // 3. Person nodes. col*COL_W is the centre x; convert to top-left.
  for (const id of personIds) {
    const cx = col.get(id)! * COL_W;
    const cy = gen.get(id)! * ROW_H;
    nodes.push({
      id,
      kind: "person",
      x: cx - CARD_W / 2,
      y: cy - CARD_H / 2,
      width: CARD_W,
      height: CARD_H,
      unrelated: false,
    });
  }

  // 4. Union nodes sit at the centre of their parents, on the half-row between
  // the parents' and children's generations.
  for (const uid of unionIds) {
    const u = unionById.get(uid);
    if (!u) continue;
    const parentCols = u.parents
      .filter((p) => col.has(p))
      .map((p) => col.get(p)!);
    const parentGen = u.parents
      .map((p) => gen.get(p))
      .find((g): g is number => g != null);
    const cx =
      (parentCols.length
        ? parentCols.reduce((a, b) => a + b, 0) / parentCols.length
        : 0) * COL_W;
    const cy = ((parentGen ?? 0) + 0.5) * ROW_H;
    nodes.push({
      id: uid,
      kind: "union",
      x: cx - 0.5,
      y: cy - 0.5,
      width: 1,
      height: 1,
      unrelated: false,
    });
  }

  return nodes;
}
