import dagre from "dagre";
import type { FamilyGraph, IndexedGraph } from "@/lib/kinship";
import { indexGraph } from "@/lib/kinship";

export interface TreeNode {
  id: string;
  data: {
    label: string;
    photoUrl?: string | null;
    dob?: string | null;
    dod?: string | null;
    isLiving?: boolean;
    isPlaceholder?: boolean;
    isFocus?: boolean;
  };
  position: { x: number; y: number };
  type?: string;
  width?: number;
  height?: number;
}

export interface TreeEdge {
  id: string;
  source: string;
  target: string;
  type: "parent" | "partner";
  data: {
    parentKind?: "biological" | "adoptive" | "step";
    partnershipStatus?: "current" | "former" | "widowed";
    partnershipKind?: "marriage" | "partnership";
  };
}

export interface TreeBuildOptions {
  focusId: string;
  depth: number;
  showPartners?: boolean;
  showSiblings?: boolean;
  ancestorsOnly?: boolean;
  descendantsOnly?: boolean;
}

const NODE_W = 200;
const NODE_H = 76;

/**
 * Walk outward from the focus person up to `depth` hops via parent_child edges.
 * Optionally include partners + siblings at the visited nodes.
 */
export function collectVisibleIds(
  graph: FamilyGraph,
  idx: IndexedGraph,
  opts: TreeBuildOptions,
): { ids: Set<string>; depthOf: Map<string, number> } {
  const ids = new Set<string>([opts.focusId]);
  const depthOf = new Map<string, number>([[opts.focusId, 0]]);
  const queue: Array<{ id: string; d: number }> = [{ id: opts.focusId, d: 0 }];

  while (queue.length) {
    const { id, d } = queue.shift()!;
    if (d >= opts.depth) continue;

    if (!opts.descendantsOnly) {
      for (const { id: pid } of idx.parentsOf.get(id) ?? []) {
        if (!ids.has(pid)) {
          ids.add(pid);
          depthOf.set(pid, d + 1);
          queue.push({ id: pid, d: d + 1 });
        }
      }
    }
    if (!opts.ancestorsOnly) {
      for (const { id: cid } of idx.childrenOf.get(id) ?? []) {
        if (!ids.has(cid)) {
          ids.add(cid);
          depthOf.set(cid, d + 1);
          queue.push({ id: cid, d: d + 1 });
        }
      }
    }
  }

  if (opts.showSiblings) {
    const toAdd = new Set<string>();
    for (const id of ids) {
      for (const { id: pid } of idx.parentsOf.get(id) ?? []) {
        for (const { id: sid } of idx.childrenOf.get(pid) ?? []) {
          if (!ids.has(sid)) toAdd.add(sid);
        }
      }
    }
    for (const sid of toAdd) {
      ids.add(sid);
      depthOf.set(sid, depthOf.get(opts.focusId) ?? 0);
    }
  }

  if (opts.showPartners ?? true) {
    const toAdd = new Set<string>();
    for (const id of ids) {
      for (const { id: pid } of idx.partnersOf.get(id) ?? []) {
        if (!ids.has(pid)) toAdd.add(pid);
      }
    }
    for (const pid of toAdd) {
      ids.add(pid);
      depthOf.set(pid, depthOf.get(opts.focusId) ?? 0);
    }
  }

  return { ids, depthOf };
}

export function buildTree(
  graph: FamilyGraph,
  opts: TreeBuildOptions,
  personMeta: Record<
    string,
    {
      displayName: string;
      photoUrl?: string | null;
      dob?: string | null;
      dod?: string | null;
      isLiving?: boolean;
      isPlaceholder?: boolean;
    }
  >,
): { nodes: TreeNode[]; edges: TreeEdge[] } {
  const idx = indexGraph(graph);
  const { ids } = collectVisibleIds(graph, idx, opts);

  const g = new dagre.graphlib.Graph();
  g.setGraph({
    rankdir: "TB",
    nodesep: 36,
    ranksep: 64,
    edgesep: 16,
    marginx: 24,
    marginy: 24,
  });
  g.setDefaultEdgeLabel(() => ({}));

  for (const id of ids) {
    g.setNode(id, { width: NODE_W, height: NODE_H });
  }
  const edgesArr: TreeEdge[] = [];

  for (const e of graph.parentEdges) {
    if (!ids.has(e.childId) || !ids.has(e.parentId)) continue;
    g.setEdge(e.parentId, e.childId);
    edgesArr.push({
      id: `pc:${e.parentId}:${e.childId}`,
      source: e.parentId,
      target: e.childId,
      type: "parent",
      data: { parentKind: e.kind },
    });
  }

  // Partnerships are laid out as siblings via a shared rank — we don't add
  // them to dagre because dagre doesn't model lateral edges well. We'll
  // just render them as separate edges between their nodes.
  for (const p of graph.partnerships) {
    if (!ids.has(p.aId) || !ids.has(p.bId)) continue;
    edgesArr.push({
      id: `pa:${p.aId}:${p.bId}`,
      source: p.aId,
      target: p.bId,
      type: "partner",
      data: { partnershipKind: p.kind, partnershipStatus: p.status },
    });
  }

  dagre.layout(g);

  const nodes: TreeNode[] = [];
  for (const id of ids) {
    const layout = g.node(id);
    const meta = personMeta[id];
    nodes.push({
      id,
      position: { x: layout.x - NODE_W / 2, y: layout.y - NODE_H / 2 },
      width: NODE_W,
      height: NODE_H,
      type: "personNode",
      data: {
        label: meta?.displayName ?? id,
        photoUrl: meta?.photoUrl ?? null,
        dob: meta?.dob ?? null,
        dod: meta?.dod ?? null,
        isLiving: meta?.isLiving,
        isPlaceholder: meta?.isPlaceholder,
        isFocus: id === opts.focusId,
      },
    });
  }

  return { nodes, edges: edgesArr };
}
