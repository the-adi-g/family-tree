/**
 * Plain types for the kinship engine. Independent of the DB schema —
 * the DB layer maps `persons`/`parent_child`/`partnerships` rows into
 * these shapes before kinship math runs.
 */

export type Gender = "male" | "female" | "other" | "unknown";

export interface KinPerson {
  id: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  gender: Gender;
  isPlaceholder?: boolean;
}

export type ParentKind = "biological" | "adoptive" | "step";

export interface ParentEdge {
  childId: string;
  parentId: string;
  kind: ParentKind;
}

export type PartnershipKind = "marriage" | "partnership";
export type PartnershipStatus = "current" | "former" | "widowed";

export interface PartnerEdge {
  aId: string;
  bId: string;
  kind: PartnershipKind;
  status: PartnershipStatus;
}

export interface FamilyGraph {
  persons: KinPerson[];
  parentEdges: ParentEdge[];
  partnerships: PartnerEdge[];
}

/** A resolved relationship between two people. */
export type RelationshipKind =
  | "self"
  | "ancestor"
  | "descendant"
  | "sibling"
  | "partner"
  | "avuncular"
  | "cousin"
  | "in-law"
  | "step"
  | "unrelated";

export interface RelationshipPath {
  /** Sequence of person ids visited from "from" to "to". */
  nodes: string[];
  /** Edges interleaved with nodes; length = nodes.length - 1. */
  edges: PathEdge[];
}

export interface PathEdge {
  /** Direction relative to the previous node in the path. */
  type:
    | "parent" // moved up to a parent
    | "child" // moved down to a child
    | "partner"; // moved laterally to a partner
  /** For parent/child edges: was it biological / adoptive / step? */
  parentKind?: ParentKind;
  /** For partner edges. */
  partnerStatus?: PartnershipStatus;
}

export interface Relationship {
  kind: RelationshipKind;
  /** Generations between A and B for ancestor/descendant (1 = parent/child). */
  generations?: number;
  /** Cousin degree (1 = first cousins). */
  degree?: number;
  /** Times removed (0 = same generation). */
  removed?: number;
  /**
   * For avuncular relationships: "up" → `to` is `from`'s (great-)aunt/uncle;
   * "down" → `to` is `from`'s (great-)niece/nephew. `generations` holds the
   * generational gap (1 = aunt/uncle, 2 = great-aunt/uncle, …).
   */
  direction?: "up" | "down";
  /** True when the relationship shares only one common ancestor (half). */
  half?: boolean;
  /** True when the path traverses an adoptive parent_child edge. */
  adoptive?: boolean;
  /** True when the relationship is mediated by a partnership (in-law/step). */
  viaPartnership?: boolean;
  /** Maternal / paternal / mixed — based on the common ancestor's gender. */
  viaSide?: "maternal" | "paternal" | "mixed";
  /** Human-readable label, e.g. "2nd cousin once removed". */
  label: string;
  /** Path the relationship walked. */
  path: RelationshipPath;
  /** Other paths between the same two people (e.g. cousins who also married). */
  alternates?: Relationship[];
}
