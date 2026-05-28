import dagre from "@dagrejs/dagre";
import { indexGraph, type FamilyGraph } from "@/lib/kinship";
import { layoutFocusRooted } from "./focusLayout";
import { CARD_W, CARD_H } from "./cardDimensions";

export { CARD_W, CARD_H };

/**
 * Lays out the *entire* family graph at once (every connected component) into
 * tidy generation rows, so collaterals (aunts/uncles/cousins) are always
 * visible regardless of which person is focused.
 *
 * Model: GEDCOM-style "union" nodes. Every distinct set of parents gets an
 * invisible union node; edges run parent → union → child. Childless couples
 * also get a union so spouses share a rank and sit adjacent. Each connected
 * component is laid out independently and tiled left-to-right so disconnected
 * people (including edgeless orphans) never overlap the main tree.
 */

const UNION_SIZE = 1;
const COMPONENT_GAP = 120;

export interface LayoutNode {
  id: string;
  kind: "person" | "union";
  /** top-left, as React Flow expects */
  x: number;
  y: number;
  width: number;
  height: number;
  /** true when this node is NOT in the focused person's component */
  unrelated: boolean;
}

export interface LayoutEdge {
  id: string;
  source: string;
  target: string;
}

export interface TreeLayout {
  nodes: LayoutNode[];
  edges: LayoutEdge[];
  width: number;
  height: number;
}

const isUnionId = (id: string) => id.startsWith("u:");

export function layoutFamilyGraph(
  graph: FamilyGraph,
  focusId?: string,
): TreeLayout {
  const idx = indexGraph(graph);

  // 1. Build union nodes keyed by their exact parent-set.
  const unions = new Map<string, { parents: string[]; children: string[] }>();
  for (const p of graph.persons) {
    const parents = (idx.parentsOf.get(p.id) ?? []).map((x) => x.id);
    if (parents.length === 0) continue;
    const key = [...parents].sort().join("+");
    let u = unions.get(key);
    if (!u) {
      u = { parents: [...parents].sort(), children: [] };
      unions.set(key, u);
    }
    u.children.push(p.id);
  }
  // Childless couples: give them a union so partners align and sit together.
  for (const part of graph.partnerships) {
    const key = [part.aId, part.bId].sort().join("+");
    if (unions.has(key)) continue;
    unions.set(key, { parents: [part.aId, part.bId].sort(), children: [] });
  }

  // 2. Edges through unions.
  const edges: LayoutEdge[] = [];
  for (const [key, u] of unions) {
    const uid = `u:${key}`;
    for (const par of u.parents) {
      edges.push({ id: `e:${par}->${uid}`, source: par, target: uid });
    }
    for (const ch of u.children) {
      edges.push({ id: `e:${uid}->${ch}`, source: uid, target: ch });
    }
  }

  const allIds = [
    ...graph.persons.map((p) => p.id),
    ...[...unions.keys()].map((k) => `u:${k}`),
  ];

  // 3. Connected components (undirected) over persons + unions.
  const adj = new Map<string, string[]>();
  for (const id of allIds) adj.set(id, []);
  for (const e of edges) {
    adj.get(e.source)!.push(e.target);
    adj.get(e.target)!.push(e.source);
  }
  const seen = new Set<string>();
  const components: string[][] = [];
  for (const id of allIds) {
    if (seen.has(id)) continue;
    const comp: string[] = [];
    const queue = [id];
    seen.add(id);
    while (queue.length) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const nx of adj.get(cur) ?? []) {
        if (!seen.has(nx)) {
          seen.add(nx);
          queue.push(nx);
        }
      }
    }
    components.push(comp);
  }

  // 4. Lay out each component with dagre into *local* (top-left) coordinates.
  interface PlacedComponent {
    nodes: LayoutNode[];
    width: number;
    containsFocus: boolean;
  }
  const placed: PlacedComponent[] = [];

  // Union members keyed by full node id, for the focus-rooted layout.
  const unionById = new Map(
    [...unions].map(([key, u]) => [`u:${key}`, u] as const),
  );

  const extent = (nodes: LayoutNode[]): number => {
    if (!nodes.length) return 0;
    let lo = Infinity;
    let hi = -Infinity;
    for (const n of nodes) {
      lo = Math.min(lo, n.x);
      hi = Math.max(hi, n.x + n.width);
    }
    return hi - lo;
  };

  for (const comp of components) {
    const compSet = new Set(comp);
    const containsFocus = focusId != null && compSet.has(focusId);

    // The focused person's component gets the focus-rooted "rings" layout so
    // immediate family clusters around them; every other component keeps the
    // tidy dagre generational layout.
    if (containsFocus) {
      const compNodes = layoutFocusRooted({
        personIds: comp.filter((id) => !isUnionId(id)),
        unionIds: comp.filter(isUnionId),
        unionById,
        focusId: focusId!,
        idx,
      });
      placed.push({
        nodes: compNodes,
        width: extent(compNodes),
        containsFocus: true,
      });
      continue;
    }

    const g = new dagre.graphlib.Graph();
    g.setGraph({ rankdir: "TB", nodesep: 36, ranksep: 60, marginx: 8, marginy: 8 });
    g.setDefaultEdgeLabel(() => ({}));

    for (const id of comp) {
      const union = isUnionId(id);
      g.setNode(id, {
        width: union ? UNION_SIZE : CARD_W,
        height: union ? UNION_SIZE : CARD_H,
      });
    }
    for (const e of edges) {
      if (compSet.has(e.source) && compSet.has(e.target)) {
        g.setEdge(e.source, e.target);
      }
    }

    dagre.layout(g);
    const gw = g.graph().width ?? 0;

    const compNodes: LayoutNode[] = [];
    for (const id of comp) {
      const n = g.node(id);
      if (!n) continue;
      const union = isUnionId(id);
      const w = union ? UNION_SIZE : CARD_W;
      const h = union ? UNION_SIZE : CARD_H;
      // dagre gives centers; React Flow wants top-left.
      compNodes.push({
        id,
        kind: union ? "union" : "person",
        x: n.x - w / 2,
        y: n.y - h / 2,
        width: w,
        height: h,
        unrelated: false,
      });
    }
    placed.push({
      nodes: compNodes,
      width: gw,
      containsFocus: false,
    });
  }

  // 5. Position components horizontally. With a focus, center its component on
  // the focused person (so their bloodline is the central spine) and push the
  // unrelated components clear to either side, flagged so the UI can dim them.
  // Without a focus, tile every component left-to-right from x=0 as before.
  const anchorIdx = placed.findIndex((p) => p.containsFocus);
  const nodes: LayoutNode[] = [];

  if (anchorIdx === -1) {
    let xCursor = 0;
    for (const p of placed) {
      for (const n of p.nodes) nodes.push({ ...n, x: n.x + xCursor });
      xCursor += p.width + COMPONENT_GAP;
    }
  } else {
    const anchor = placed[anchorIdx];
    const focusNode = anchor.nodes.find((n) => n.id === focusId)!;
    const offset = -(focusNode.x + focusNode.width / 2); // focus center -> x=0
    let leftEdge = Infinity;
    let rightEdge = -Infinity;
    for (const n of anchor.nodes) {
      const node = { ...n, x: n.x + offset, unrelated: false };
      nodes.push(node);
      leftEdge = Math.min(leftEdge, node.x);
      rightEdge = Math.max(rightEdge, node.x + node.width);
    }
    // Alternate remaining components right, left, right, … of the anchor.
    let toRight = true;
    for (let i = 0; i < placed.length; i++) {
      if (i === anchorIdx) continue;
      const p = placed[i];
      let compOffset: number;
      if (toRight) {
        compOffset = rightEdge + COMPONENT_GAP;
        rightEdge = compOffset + p.width;
      } else {
        compOffset = leftEdge - COMPONENT_GAP - p.width;
        leftEdge = compOffset;
      }
      for (const n of p.nodes) {
        nodes.push({ ...n, x: n.x + compOffset, unrelated: true });
      }
      toRight = !toRight;
    }
  }

  // 6. Overall extents (x may be negative once a focus is centered on 0).
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    maxX = Math.max(maxX, n.x + n.width);
    minY = Math.min(minY, n.y);
    maxY = Math.max(maxY, n.y + n.height);
  }
  if (!nodes.length) {
    minX = maxX = minY = maxY = 0;
  }

  return {
    nodes,
    edges,
    width: maxX - minX,
    height: maxY - minY,
  };
}
