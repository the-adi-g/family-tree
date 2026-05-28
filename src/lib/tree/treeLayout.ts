import dagre from "@dagrejs/dagre";
import { indexGraph, type FamilyGraph } from "@/lib/kinship";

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

export const CARD_W = 220;
export const CARD_H = 84;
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

export function layoutFamilyGraph(graph: FamilyGraph): TreeLayout {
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

  // 4. Lay out each component with dagre, then tile horizontally.
  const nodes: LayoutNode[] = [];
  let xCursor = 0;
  let maxHeight = 0;

  for (const comp of components) {
    const compSet = new Set(comp);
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
    const gh = g.graph().height ?? 0;

    for (const id of comp) {
      const n = g.node(id);
      if (!n) continue;
      const union = isUnionId(id);
      const w = union ? UNION_SIZE : CARD_W;
      const h = union ? UNION_SIZE : CARD_H;
      nodes.push({
        id,
        kind: union ? "union" : "person",
        // dagre gives centers; React Flow wants top-left. Add the tile offset.
        x: xCursor + n.x - w / 2,
        y: n.y - h / 2,
        width: w,
        height: h,
      });
    }

    xCursor += gw + COMPONENT_GAP;
    maxHeight = Math.max(maxHeight, gh);
  }

  return {
    nodes,
    edges,
    width: Math.max(0, xCursor - COMPONENT_GAP),
    height: maxHeight,
  };
}
