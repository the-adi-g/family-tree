import { indexGraph, type IndexedGraph } from "./graph";
import { labelFor } from "./labels";
import type {
  FamilyGraph,
  Relationship,
  RelationshipPath,
  PathEdge,
  KinPerson,
} from "./types";

/**
 * Per-ancestor metadata reachable from a starting node.
 * `dist` is the number of parent edges traversed (1 = parent, 2 = grandparent).
 * `path` records the chain of ids from the start (exclusive) to this ancestor
 * (inclusive).
 * `anyAdoptive` is true if any edge along the path was adoptive.
 */
interface AncestorInfo {
  dist: number;
  path: string[];
  parentKinds: Array<"biological" | "adoptive" | "step">;
}

function bfsAncestors(idx: IndexedGraph, startId: string): Map<string, AncestorInfo> {
  const result = new Map<string, AncestorInfo>();
  result.set(startId, { dist: 0, path: [], parentKinds: [] });
  const queue: string[] = [startId];
  while (queue.length) {
    const cur = queue.shift()!;
    const info = result.get(cur)!;
    const parents = idx.parentsOf.get(cur) ?? [];
    for (const { id: parentId, kind } of parents) {
      if (result.has(parentId)) continue;
      result.set(parentId, {
        dist: info.dist + 1,
        path: [...info.path, parentId],
        parentKinds: [...info.parentKinds, kind],
      });
      queue.push(parentId);
    }
  }
  return result;
}

function pathFromAncestorWalk(
  startId: string,
  ancestorInfo: AncestorInfo,
  direction: "up" | "down",
): RelationshipPath {
  // direction "up" → start ascends to each id in ancestorInfo.path
  // direction "down" → start descends; reverse the path
  const seq = direction === "up" ? ancestorInfo.path : [...ancestorInfo.path].reverse();
  const nodes = [startId, ...seq];
  const edges: PathEdge[] = ancestorInfo.parentKinds.map((kind) => ({
    type: direction === "up" ? "parent" : "child",
    parentKind: kind,
  }));
  if (direction === "down") edges.reverse();
  return { nodes, edges };
}

function joinPaths(
  upPath: RelationshipPath,
  downPath: RelationshipPath,
): RelationshipPath {
  // upPath ends at common ancestor; downPath starts at common ancestor
  const nodes = [...upPath.nodes, ...downPath.nodes.slice(1)];
  const edges = [...upPath.edges, ...downPath.edges];
  return { nodes, edges };
}

function sideForCommonAncestor(
  fromAncestor: AncestorInfo,
  ancestorPerson: KinPerson | undefined,
): "maternal" | "paternal" | "mixed" | undefined {
  // If the *first* hop on from's side is a male parent → paternal side,
  // female → maternal. Unknown → undefined.
  const firstKind = fromAncestor.path[0];
  if (!firstKind || !ancestorPerson) return undefined;
  // We need the gender of the first parent on the path from `from` upward.
  // ancestorPerson here is the common ancestor — use its gender as a fallback.
  if (ancestorPerson.gender === "male") return "paternal";
  if (ancestorPerson.gender === "female") return "maternal";
  return undefined;
}

/**
 * Main entry: compute the relationship from `fromId` to `toId`.
 *
 * The label is rendered as "from's [label] is to" — e.g. relationship(me, dad)
 * yields { kind: 'ancestor', generations: 1, label: 'father' }.
 */
export function relationship(
  graphOrIndex: FamilyGraph | IndexedGraph,
  fromId: string,
  toId: string,
): Relationship {
  const idx: IndexedGraph =
    "byId" in graphOrIndex ? graphOrIndex : indexGraph(graphOrIndex);

  if (fromId === toId) {
    return { kind: "self", label: "self", path: { nodes: [fromId], edges: [] } };
  }

  const toPerson = idx.byId.get(toId);
  const toGender = toPerson?.gender ?? "unknown";

  const fromAncestors = bfsAncestors(idx, fromId);
  const toAncestors = bfsAncestors(idx, toId);

  // Case 1: to is a direct ancestor of from.
  const fromToToAsAncestor = fromAncestors.get(toId);
  if (fromToToAsAncestor && fromToToAsAncestor.dist > 0) {
    const adoptive = fromToToAsAncestor.parentKinds.some((k) => k === "adoptive");
    const rel: Relationship = {
      kind: "ancestor",
      generations: fromToToAsAncestor.dist,
      adoptive: adoptive || undefined,
      path: pathFromAncestorWalk(fromId, fromToToAsAncestor, "up"),
      label: "",
    };
    rel.label = labelFor(rel, toGender);
    return rel;
  }

  // Case 2: to is a direct descendant of from (= from is ancestor of to).
  const toFromAsAncestor = toAncestors.get(fromId);
  if (toFromAsAncestor && toFromAsAncestor.dist > 0) {
    const adoptive = toFromAsAncestor.parentKinds.some((k) => k === "adoptive");
    // Path: from descends through reversed ancestor chain of to.
    const path = pathFromAncestorWalk(toId, toFromAsAncestor, "up");
    // Reverse for the from→to orientation
    const nodes = [...path.nodes].reverse();
    const edges = [...path.edges].reverse().map((e) => ({ ...e, type: "child" as const }));
    const rel: Relationship = {
      kind: "descendant",
      generations: toFromAsAncestor.dist,
      adoptive: adoptive || undefined,
      path: { nodes, edges },
      label: "",
    };
    rel.label = labelFor(rel, toGender);
    return rel;
  }

  // Case 3: common ancestor.
  let best: {
    ancestorId: string;
    distFrom: number;
    distTo: number;
    fromInfo: AncestorInfo;
    toInfo: AncestorInfo;
  } | null = null;

  // Collect all common ancestors; pick by lowest sum-of-distances.
  for (const [aId, fromInfo] of fromAncestors) {
    if (aId === fromId) continue;
    const toInfo = toAncestors.get(aId);
    if (!toInfo) continue;
    const sum = fromInfo.dist + toInfo.dist;
    if (
      !best ||
      sum < best.distFrom + best.distTo ||
      // tiebreak: smaller distFrom (closer common ancestor on from's side)
      (sum === best.distFrom + best.distTo && fromInfo.dist < best.distFrom)
    ) {
      best = {
        ancestorId: aId,
        distFrom: fromInfo.dist,
        distTo: toInfo.dist,
        fromInfo,
        toInfo,
      };
    }
  }

  if (best) {
    // Determine "half" status: how many common ancestors exist at the closest
    // generation level on both sides? If two (a couple), it's full; one is half.
    const sum = best.distFrom + best.distTo;
    const sameLevelCommon: string[] = [];
    for (const [aId, fromInfo] of fromAncestors) {
      const toInfo = toAncestors.get(aId);
      if (
        toInfo &&
        fromInfo.dist === best.distFrom &&
        toInfo.dist === best.distTo &&
        fromInfo.dist + toInfo.dist === sum
      ) {
        sameLevelCommon.push(aId);
      }
    }
    const half = sameLevelCommon.length === 1;

    const upPath = pathFromAncestorWalk(fromId, best.fromInfo, "up");
    const downPath = pathFromAncestorWalk(toId, best.toInfo, "up");
    // reverse the down path so it goes from ancestor → to
    const downReversed: RelationshipPath = {
      nodes: [...downPath.nodes].reverse(),
      edges: [...downPath.edges].reverse().map((e) => ({ ...e, type: "child" as const })),
    };
    const path = joinPaths(upPath, downReversed);

    const adoptive =
      best.fromInfo.parentKinds.some((k) => k === "adoptive") ||
      best.toInfo.parentKinds.some((k) => k === "adoptive");

    const viaSide = sideForCommonAncestor(best.fromInfo, idx.byId.get(best.ancestorId));

    // Siblings: both distances == 1 (shared parent).
    if (best.distFrom === 1 && best.distTo === 1) {
      const rel: Relationship = {
        kind: "sibling",
        generations: 0,
        half,
        adoptive: adoptive || undefined,
        viaSide,
        path,
        label: "",
      };
      rel.label = labelFor(rel, toGender);
      return rel;
    }

    const minDist = Math.min(best.distFrom, best.distTo);
    const removed = Math.abs(best.distFrom - best.distTo);

    // Avuncular: one person is a *direct child* of the common ancestor
    // (minDist === 1) while the other is further down. That's an
    // aunt/uncle ↔ niece/nephew bond, NOT a cousin. (The sibling case,
    // distFrom === distTo === 1, was already handled above.)
    if (minDist === 1) {
      // from further from the ancestor → to is the elder (from's aunt/uncle).
      const direction = best.distFrom > best.distTo ? "up" : "down";
      const rel: Relationship = {
        kind: "avuncular",
        direction,
        generations: removed, // 1 = aunt/uncle, 2 = great-, …
        half,
        adoptive: adoptive || undefined,
        viaSide,
        path,
        label: "",
      };
      rel.label = labelFor(rel, toGender);
      return rel;
    }

    // Cousins: degree = min - 1, removed = |distA - distB|.
    const degree = minDist - 1;
    const rel: Relationship = {
      kind: "cousin",
      degree,
      removed,
      half,
      adoptive: adoptive || undefined,
      viaSide,
      path,
      label: "",
    };
    rel.label = labelFor(rel, toGender);
    return rel;
  }

  // Case 4: partnership-mediated relationships.

  // 4a: direct partner
  for (const partner of idx.partnersOf.get(fromId) ?? []) {
    if (partner.id === toId) {
      const rel: Relationship = {
        kind: "partner",
        viaPartnership: true,
        path: {
          nodes: [fromId, toId],
          edges: [{ type: "partner", partnerStatus: partner.status }],
        },
        label: "",
      };
      rel.label = labelFor(rel, toGender);
      return rel;
    }
  }

  // 4b: step-parent — to is from's parent's current partner (not also from's parent).
  for (const { id: parentId } of idx.parentsOf.get(fromId) ?? []) {
    const partners = idx.partnersOf.get(parentId) ?? [];
    for (const partner of partners) {
      if (partner.id === toId && partner.status === "current") {
        const isAlsoParent = (idx.parentsOf.get(fromId) ?? []).some(
          (p) => p.id === toId,
        );
        if (!isAlsoParent) {
          const rel: Relationship = {
            kind: "step",
            generations: 1,
            viaPartnership: true,
            path: {
              nodes: [fromId, parentId, toId],
              edges: [
                { type: "parent" },
                { type: "partner", partnerStatus: partner.status },
              ],
            },
            label: "",
          };
          rel.label = labelFor(rel, toGender);
          return rel;
        }
      }
    }
  }

  // 4c: step-child — to has a parent who is from's current partner (and to is not from's biological child).
  for (const partner of idx.partnersOf.get(fromId) ?? []) {
    if (partner.status !== "current") continue;
    const childrenOfPartner = idx.childrenOf.get(partner.id) ?? [];
    for (const child of childrenOfPartner) {
      if (child.id === toId) {
        const alsoBio = (idx.childrenOf.get(fromId) ?? []).some(
          (c) => c.id === toId,
        );
        if (!alsoBio) {
          const rel: Relationship = {
            kind: "step",
            generations: -1,
            viaPartnership: true,
            path: {
              nodes: [fromId, partner.id, toId],
              edges: [
                { type: "partner", partnerStatus: partner.status },
                { type: "child" },
              ],
            },
            label: "",
          };
          rel.label = labelFor(rel, toGender);
          return rel;
        }
      }
    }
  }

  // 4d: step-sibling — share a step-parent (i.e. from's step-parent has a child that's not from).
  for (const { id: parentId } of idx.parentsOf.get(fromId) ?? []) {
    for (const partner of idx.partnersOf.get(parentId) ?? []) {
      if (partner.status !== "current") continue;
      const partnerIsAlsoMyParent = (idx.parentsOf.get(fromId) ?? []).some(
        (p) => p.id === partner.id,
      );
      if (partnerIsAlsoMyParent) continue;
      const stepParentChildren = idx.childrenOf.get(partner.id) ?? [];
      for (const child of stepParentChildren) {
        if (child.id === toId && child.id !== fromId) {
          // Confirm we don't share a blood parent (otherwise it'd be sibling, handled above)
          const rel: Relationship = {
            kind: "step",
            generations: 0,
            viaPartnership: true,
            path: {
              nodes: [fromId, parentId, partner.id, toId],
              edges: [
                { type: "parent" },
                { type: "partner", partnerStatus: partner.status },
                { type: "child" },
              ],
            },
            label: "",
          };
          rel.label = labelFor(rel, toGender);
          return rel;
        }
      }
    }
  }

  // 4e: in-law via from's partner.
  for (const partner of idx.partnersOf.get(fromId) ?? []) {
    if (partner.status !== "current") continue;
    const partnerAncestors = bfsAncestors(idx, partner.id);
    // parent-in-law: to is partner's parent
    const asAnc = partnerAncestors.get(toId);
    if (asAnc && asAnc.dist === 1) {
      const rel: Relationship = {
        kind: "in-law",
        generations: 1,
        viaPartnership: true,
        path: {
          nodes: [fromId, partner.id, toId],
          edges: [
            { type: "partner", partnerStatus: partner.status },
            { type: "parent" },
          ],
        },
        label: "",
      };
      rel.label = labelFor(rel, toGender);
      return rel;
    }
    // sibling-in-law via spouse: to is partner's sibling
    if (asAnc === undefined) {
      // try common ancestor between partner and to at dist 1+1
      const toAnc2 = bfsAncestors(idx, toId);
      let isSibOfPartner = false;
      for (const [aId, partInfo] of partnerAncestors) {
        const toInfo = toAnc2.get(aId);
        if (toInfo && partInfo.dist === 1 && toInfo.dist === 1) {
          isSibOfPartner = true;
          break;
        }
      }
      if (isSibOfPartner) {
        const rel: Relationship = {
          kind: "in-law",
          generations: 0,
          viaPartnership: true,
          path: { nodes: [fromId, partner.id, toId], edges: [] },
          label: "",
        };
        rel.label = labelFor(rel, toGender);
        return rel;
      }
    }
  }

  // 4f: sibling-in-law: from has a sibling whose current partner is to.
  for (const [aId, info] of fromAncestors) {
    if (info.dist !== 1) continue;
    // siblings share this parent aId
    const siblings = idx.childrenOf.get(aId) ?? [];
    for (const sib of siblings) {
      if (sib.id === fromId) continue;
      for (const sibPartner of idx.partnersOf.get(sib.id) ?? []) {
        if (sibPartner.id === toId && sibPartner.status === "current") {
          const rel: Relationship = {
            kind: "in-law",
            generations: 0,
            viaPartnership: true,
            path: { nodes: [fromId, aId, sib.id, toId], edges: [] },
            label: "",
          };
          rel.label = labelFor(rel, toGender);
          return rel;
        }
      }
    }
  }

  // Default: unrelated
  return {
    kind: "unrelated",
    label: "unrelated",
    path: { nodes: [fromId, toId], edges: [] },
  };
}
