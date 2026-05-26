import type {
  FamilyGraph,
  KinPerson,
  ParentEdge,
  PartnerEdge,
} from "./types";

/**
 * Indexed adjacency view of a FamilyGraph. Built once per graph and reused
 * across many relationship() calls. Pure object — no class.
 */
export interface IndexedGraph {
  byId: Map<string, KinPerson>;
  /** parentId[] for each personId, with edge kind preserved */
  parentsOf: Map<string, Array<{ id: string; kind: ParentEdge["kind"] }>>;
  /** childId[] for each personId, with edge kind preserved */
  childrenOf: Map<string, Array<{ id: string; kind: ParentEdge["kind"] }>>;
  /** partnerId[] for each personId, with status */
  partnersOf: Map<
    string,
    Array<{ id: string; status: PartnerEdge["status"] }>
  >;
}

export function indexGraph(graph: FamilyGraph): IndexedGraph {
  const byId = new Map<string, KinPerson>();
  for (const p of graph.persons) byId.set(p.id, p);

  const parentsOf = new Map<
    string,
    Array<{ id: string; kind: ParentEdge["kind"] }>
  >();
  const childrenOf = new Map<
    string,
    Array<{ id: string; kind: ParentEdge["kind"] }>
  >();
  for (const e of graph.parentEdges) {
    if (!parentsOf.has(e.childId)) parentsOf.set(e.childId, []);
    parentsOf.get(e.childId)!.push({ id: e.parentId, kind: e.kind });
    if (!childrenOf.has(e.parentId)) childrenOf.set(e.parentId, []);
    childrenOf.get(e.parentId)!.push({ id: e.childId, kind: e.kind });
  }

  const partnersOf = new Map<
    string,
    Array<{ id: string; status: PartnerEdge["status"] }>
  >();
  for (const e of graph.partnerships) {
    if (!partnersOf.has(e.aId)) partnersOf.set(e.aId, []);
    partnersOf.get(e.aId)!.push({ id: e.bId, status: e.status });
    if (!partnersOf.has(e.bId)) partnersOf.set(e.bId, []);
    partnersOf.get(e.bId)!.push({ id: e.aId, status: e.status });
  }

  return { byId, parentsOf, childrenOf, partnersOf };
}
