import type { FamilyGraph, KinPerson, ParentEdge, PartnerEdge, Gender } from "../types";

function p(
  id: string,
  gender: Gender = "unknown",
  extras: Partial<KinPerson> = {},
): KinPerson {
  return {
    id,
    gender,
    firstName: id,
    lastName: "",
    displayName: id,
    ...extras,
  };
}

function pc(childId: string, parentId: string, kind: ParentEdge["kind"] = "biological"): ParentEdge {
  return { childId, parentId, kind };
}

function pair(aId: string, bId: string, status: PartnerEdge["status"] = "current"): PartnerEdge {
  // canonicalize for fixtures by string order
  const [a, b] = aId < bId ? [aId, bId] : [bId, aId];
  return { aId: a, bId: b, kind: "marriage", status };
}

/**
 * Direct lineage tree
 *
 *   GF━┓ GM             GF2━┓ GM2
 *      F     ────━     M
 *           └─── ME ────── SIB
 */
export const simpleTree: FamilyGraph = {
  persons: [
    p("ME", "male"),
    p("SIB", "female"),
    p("F", "male"),
    p("M", "female"),
    p("GF", "male"),
    p("GM", "female"),
    p("GF2", "male"),
    p("GM2", "female"),
  ],
  parentEdges: [
    pc("ME", "F"),
    pc("ME", "M"),
    pc("SIB", "F"),
    pc("SIB", "M"),
    pc("F", "GF"),
    pc("F", "GM"),
    pc("M", "GF2"),
    pc("M", "GM2"),
  ],
  partnerships: [pair("F", "M"), pair("GF", "GM"), pair("GF2", "GM2")],
};

/**
 * Cousins tree: ME and COUSIN share GF/GM. COUSIN's parent is UNCLE (F's brother).
 */
export const cousinsTree: FamilyGraph = {
  persons: [
    p("ME", "male"),
    p("F", "male"),
    p("UNCLE", "male"),
    p("AUNT", "female"),
    p("COUSIN", "female"),
    p("GF", "male"),
    p("GM", "female"),
    p("SECOND_COUSIN", "male"),
  ],
  parentEdges: [
    pc("ME", "F"),
    pc("F", "GF"),
    pc("F", "GM"),
    pc("UNCLE", "GF"),
    pc("UNCLE", "GM"),
    pc("COUSIN", "UNCLE"),
    pc("COUSIN", "AUNT"),
    pc("SECOND_COUSIN", "COUSIN"),
  ],
  partnerships: [pair("GF", "GM"), pair("UNCLE", "AUNT")],
};

/**
 * Avuncular tree spanning two generations of "great":
 *   GGF + GGM -> GF, GREAT_UNCLE        (GF and his brother)
 *   GF        -> F
 *   F         -> ME
 * So GREAT_UNCLE is ME's great-uncle (common ancestor GGF/GGM: ME dist 3,
 * GREAT_UNCLE dist 1).
 */
export const avuncularTree: FamilyGraph = {
  persons: [
    p("ME", "male"),
    p("F", "male"),
    p("GF", "male"),
    p("GREAT_UNCLE", "male"),
    p("GGF", "male"),
    p("GGM", "female"),
  ],
  parentEdges: [
    pc("ME", "F"),
    pc("F", "GF"),
    pc("GF", "GGF"),
    pc("GF", "GGM"),
    pc("GREAT_UNCLE", "GGF"),
    pc("GREAT_UNCLE", "GGM"),
  ],
  partnerships: [pair("GGF", "GGM")],
};

/**
 * Half-sibling tree: HS and ME share M only. F is ME's father, F2 is HS's.
 */
export const halfSiblingTree: FamilyGraph = {
  persons: [
    p("ME", "male"),
    p("HS", "female"),
    p("M", "female"),
    p("F", "male"),
    p("F2", "male"),
    p("HS_KID", "male"),
    p("ME_KID", "female"),
  ],
  parentEdges: [
    pc("ME", "F"),
    pc("ME", "M"),
    pc("HS", "F2"),
    pc("HS", "M"),
    pc("HS_KID", "HS"),
    pc("ME_KID", "ME"),
  ],
  partnerships: [],
};

/**
 * Adoptive tree: ADOPTEE has biological parents BF/BM and adoptive parents AF/AM.
 * BF and AF are siblings — adoption between relatives.
 */
export const adoptiveTree: FamilyGraph = {
  persons: [
    p("ADOPTEE", "female"),
    p("BF", "male"),
    p("BM", "female"),
    p("AF", "male"),
    p("AM", "female"),
    p("GP_BIO", "female"),
    p("GP_ADOPT", "female"),
  ],
  parentEdges: [
    pc("ADOPTEE", "BF", "biological"),
    pc("ADOPTEE", "BM", "biological"),
    pc("ADOPTEE", "AF", "adoptive"),
    pc("ADOPTEE", "AM", "adoptive"),
    pc("BF", "GP_BIO"),
    pc("AF", "GP_ADOPT"),
  ],
  partnerships: [pair("AF", "AM"), pair("BF", "BM")],
};

/**
 * Remarriage tree for step-relationships:
 *   F's first marriage to M1 → ME
 *   F's second marriage to M2 (current) → HALF
 *   M2 had STEP_SIB from a previous relationship.
 * So ME has step-mother M2 and step-sibling STEP_SIB (and half-sib HALF).
 */
export const remarriageTree: FamilyGraph = {
  persons: [
    p("ME", "male"),
    p("HALF", "female"),
    p("STEP_SIB", "male"),
    p("F", "male"),
    p("M1", "female"),
    p("M2", "female"),
    p("STEP_OTHER_DAD", "male"),
  ],
  parentEdges: [
    pc("ME", "F"),
    pc("ME", "M1"),
    pc("HALF", "F"),
    pc("HALF", "M2"),
    pc("STEP_SIB", "M2"),
    pc("STEP_SIB", "STEP_OTHER_DAD"),
  ],
  partnerships: [
    pair("F", "M1", "former"),
    pair("F", "M2", "current"),
  ],
};

/**
 * In-law tree: WIFE's parents and siblings; ME's sibling's spouse.
 */
export const inLawTree: FamilyGraph = {
  persons: [
    p("ME", "male"),
    p("WIFE", "female"),
    p("WIFE_DAD", "male"),
    p("WIFE_MOM", "female"),
    p("WIFE_SIS", "female"),
    p("WIFE_GRANDMA", "female"),
    p("MY_SIB", "male"),
    p("SIB_SPOUSE", "female"),
  ],
  parentEdges: [
    pc("WIFE", "WIFE_DAD"),
    pc("WIFE", "WIFE_MOM"),
    pc("WIFE_SIS", "WIFE_DAD"),
    pc("WIFE_SIS", "WIFE_MOM"),
    pc("WIFE_MOM", "WIFE_GRANDMA"),
    pc("MY_SIB", "WIFE_DAD"), // unrelated branch — give MY_SIB other parents
  ],
  partnerships: [pair("ME", "WIFE"), pair("MY_SIB", "SIB_SPOUSE")],
};
// fix: MY_SIB should not be wife's brother in this fixture; rewrite below

inLawTree.parentEdges = [
  { childId: "WIFE", parentId: "WIFE_DAD", kind: "biological" },
  { childId: "WIFE", parentId: "WIFE_MOM", kind: "biological" },
  { childId: "WIFE_SIS", parentId: "WIFE_DAD", kind: "biological" },
  { childId: "WIFE_SIS", parentId: "WIFE_MOM", kind: "biological" },
  { childId: "WIFE_MOM", parentId: "WIFE_GRANDMA", kind: "biological" },
];

// Add MY_SIB share parents with ME via a separate family side
inLawTree.persons.push(p("MY_DAD", "male"));
inLawTree.parentEdges.push(
  { childId: "ME", parentId: "MY_DAD", kind: "biological" },
  { childId: "MY_SIB", parentId: "MY_DAD", kind: "biological" },
);

/**
 * Unknown placeholder grandparent connecting two branches.
 */
export const placeholderTree: FamilyGraph = {
  persons: [
    p("ME", "male"),
    p("F", "male"),
    p("PH_GRANDPA", "unknown", { isPlaceholder: true }),
    p("GM", "female"),
  ],
  parentEdges: [
    pc("ME", "F"),
    pc("F", "PH_GRANDPA"),
    pc("F", "GM"),
  ],
  partnerships: [],
};

/**
 * 6-generations-deep ancestor tree, for the great^N-grandparent label.
 */
export const deepAncestorTree: FamilyGraph = (() => {
  const persons: KinPerson[] = [];
  const edges: ParentEdge[] = [];
  for (let i = 0; i <= 6; i++) {
    persons.push(p(`G${i}`, "male"));
    if (i > 0) edges.push(pc(`G${i - 1}`, `G${i}`));
  }
  return { persons, parentEdges: edges, partnerships: [] };
})();

/**
 * 3rd cousin twice removed:
 *   common ancestor C0
 *   ME side: C0 → ... 4 generations → ME (great-great-grandparent C0)
 *   OTHER side: C0 → ... 6 generations → OTHER
 */
export const removedCousinTree: FamilyGraph = (() => {
  const persons: KinPerson[] = [p("C0", "female")];
  const edges: ParentEdge[] = [];
  // ME's line: C0 → A1 → A2 → A3 → ME (4 generations up to common ancestor)
  // That means ME and OTHER share C0; ME is 4 generations from C0.
  let prev = "C0";
  for (let i = 1; i <= 4; i++) {
    const id = i === 4 ? "ME" : `A${i}`;
    persons.push(p(id, "male"));
    edges.push(pc(id, prev));
    prev = id;
  }
  // OTHER's line: C0 → B1 → B2 → B3 → B4 → B5 → OTHER (6 generations from C0)
  prev = "C0";
  for (let i = 1; i <= 6; i++) {
    const id = i === 6 ? "OTHER" : `B${i}`;
    persons.push(p(id, "female"));
    edges.push(pc(id, prev));
    prev = id;
  }
  return { persons, parentEdges: edges, partnerships: [] };
})();

/**
 * Multipath tree: two cousins (X, Y) marry. Their child Z is related to ME
 * both via X's line (1st cousins through GF/GM) and via Y's line.
 *
 * ME — F — GF/GM ←— UNCLE — X (1st cousin to ME)
 *                            └ Z (X's child, ME's 1st cousin once removed)
 * Plus: ME — M — GF2/GM2 ←— AUNT2 — Y (1st cousin to ME on mother's side)
 *                                    └ Y is Z's other parent.
 */
export const multipathTree: FamilyGraph = {
  persons: [
    p("ME", "male"),
    p("F", "male"),
    p("M", "female"),
    p("UNCLE_P", "male"),
    p("X", "male"),
    p("AUNT_M", "female"),
    p("Y", "female"),
    p("Z", "female"),
    p("GF", "male"),
    p("GM", "female"),
    p("GF2", "male"),
    p("GM2", "female"),
  ],
  parentEdges: [
    pc("ME", "F"),
    pc("ME", "M"),
    pc("F", "GF"),
    pc("F", "GM"),
    pc("UNCLE_P", "GF"),
    pc("UNCLE_P", "GM"),
    pc("X", "UNCLE_P"),
    pc("M", "GF2"),
    pc("M", "GM2"),
    pc("AUNT_M", "GF2"),
    pc("AUNT_M", "GM2"),
    pc("Y", "AUNT_M"),
    pc("Z", "X"),
    pc("Z", "Y"),
  ],
  partnerships: [pair("X", "Y")],
};
