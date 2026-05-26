import { describe, it, expect } from "vitest";
import { relationship } from "../relationship";
import {
  simpleTree,
  cousinsTree,
  halfSiblingTree,
  adoptiveTree,
  remarriageTree,
  inLawTree,
  placeholderTree,
  deepAncestorTree,
  removedCousinTree,
  multipathTree,
} from "./fixtures";

describe("relationship — direct lineage (simpleTree)", () => {
  it("father", () => {
    const r = relationship(simpleTree, "ME", "F");
    expect(r.kind).toBe("ancestor");
    expect(r.generations).toBe(1);
    expect(r.label).toBe("father");
  });

  it("mother", () => {
    const r = relationship(simpleTree, "ME", "M");
    expect(r.label).toBe("mother");
  });

  it("paternal grandfather", () => {
    const r = relationship(simpleTree, "ME", "GF");
    expect(r.kind).toBe("ancestor");
    expect(r.generations).toBe(2);
    expect(r.label).toBe("grandfather");
  });

  it("brother to sister", () => {
    const r = relationship(simpleTree, "ME", "SIB");
    expect(r.kind).toBe("sibling");
    expect(r.half).toBe(false);
    expect(r.label).toBe("sister");
  });

  it("self", () => {
    const r = relationship(simpleTree, "ME", "ME");
    expect(r.kind).toBe("self");
  });

  it("symmetry: child to parent → father, parent to child → son", () => {
    const r1 = relationship(simpleTree, "ME", "F");
    const r2 = relationship(simpleTree, "F", "ME");
    expect(r1.kind).toBe("ancestor");
    expect(r2.kind).toBe("descendant");
    expect(r2.label).toBe("son");
  });
});

describe("relationship — cousins", () => {
  it("first cousin (same generation)", () => {
    const r = relationship(cousinsTree, "ME", "COUSIN");
    expect(r.kind).toBe("cousin");
    expect(r.degree).toBe(1);
    expect(r.removed).toBe(0);
    expect(r.label).toBe("1st cousin");
  });

  it("first cousin once removed (one generation down)", () => {
    const r = relationship(cousinsTree, "ME", "SECOND_COUSIN");
    expect(r.kind).toBe("cousin");
    expect(r.degree).toBe(1);
    expect(r.removed).toBe(1);
    expect(r.label).toBe("1st cousin once removed");
  });

  it("aunt/uncle is cousin-degree-0-removed-1 → handled as cousin removed", () => {
    // ME's uncle: distFrom=2 (ME→F→GF/GM), distTo=1 (UNCLE→GF/GM)
    // degree = 1-1 = 0, removed = 1
    const r = relationship(cousinsTree, "ME", "UNCLE");
    expect(r.kind).toBe("cousin");
    expect(r.degree).toBe(0);
    expect(r.removed).toBe(1);
  });
});

describe("relationship — half siblings", () => {
  it("share only one parent → half-sister", () => {
    const r = relationship(halfSiblingTree, "ME", "HS");
    expect(r.kind).toBe("sibling");
    expect(r.half).toBe(true);
    expect(r.label).toBe("half-sister");
  });

  it("half-niece via half-sibling", () => {
    const r = relationship(halfSiblingTree, "ME", "HS_KID");
    expect(r.kind).toBe("cousin");
    expect(r.degree).toBe(0);
    expect(r.removed).toBe(1);
    expect(r.half).toBe(true);
  });
});

describe("relationship — adoptive", () => {
  it("adoptive father is an ancestor with adoptive flag", () => {
    const r = relationship(adoptiveTree, "ADOPTEE", "AF");
    expect(r.kind).toBe("ancestor");
    expect(r.adoptive).toBe(true);
    expect(r.generations).toBe(1);
  });

  it("biological father is an ancestor without adoptive flag", () => {
    const r = relationship(adoptiveTree, "ADOPTEE", "BF");
    expect(r.kind).toBe("ancestor");
    expect(r.adoptive).toBeUndefined();
  });
});

describe("relationship — step", () => {
  it("step-mother via father's current partner", () => {
    const r = relationship(remarriageTree, "ME", "M2");
    expect(r.kind).toBe("step");
    expect(r.label).toBe("step-mother");
  });

  it("half-sister via shared father, different mothers", () => {
    const r = relationship(remarriageTree, "ME", "HALF");
    expect(r.kind).toBe("sibling");
    expect(r.half).toBe(true);
    expect(r.label).toBe("half-sister");
  });

  it("step-brother via step-mother's other child", () => {
    const r = relationship(remarriageTree, "ME", "STEP_SIB");
    expect(r.kind).toBe("step");
    expect(r.generations).toBe(0);
    expect(r.label).toBe("step-brother");
  });
});

describe("relationship — in-laws", () => {
  it("father-in-law", () => {
    const r = relationship(inLawTree, "ME", "WIFE_DAD");
    expect(r.kind).toBe("in-law");
    expect(r.generations).toBe(1);
    expect(r.label).toBe("father-in-law");
  });

  it("sister-in-law via spouse's sibling", () => {
    const r = relationship(inLawTree, "ME", "WIFE_SIS");
    expect(r.kind).toBe("in-law");
    expect(r.generations).toBe(0);
    expect(r.label).toBe("sister-in-law");
  });

  it("sister-in-law via sibling's spouse", () => {
    const r = relationship(inLawTree, "ME", "SIB_SPOUSE");
    expect(r.kind).toBe("in-law");
    expect(r.generations).toBe(0);
  });

  it("wife is partner not in-law", () => {
    const r = relationship(inLawTree, "ME", "WIFE");
    expect(r.kind).toBe("partner");
    expect(r.label).toBe("wife");
  });
});

describe("relationship — placeholders", () => {
  it("relationships traverse a placeholder grandparent", () => {
    const r = relationship(placeholderTree, "ME", "PH_GRANDPA");
    expect(r.kind).toBe("ancestor");
    expect(r.generations).toBe(2);
  });
});

describe("relationship — deep ancestors", () => {
  it("6-generation ancestor", () => {
    const r = relationship(deepAncestorTree, "G0", "G6");
    expect(r.kind).toBe("ancestor");
    expect(r.generations).toBe(6);
    // 6 = great-great-great-great-grandparent
    expect(r.label.startsWith("great-great-great-great-grand")).toBe(true);
  });
});

describe("relationship — removed cousins", () => {
  it("3rd cousin twice removed", () => {
    // ME is 4 generations from C0, OTHER is 6 generations from C0
    // degree = min(4,6)-1 = 3, removed = |4-6| = 2
    const r = relationship(removedCousinTree, "ME", "OTHER");
    expect(r.kind).toBe("cousin");
    expect(r.degree).toBe(3);
    expect(r.removed).toBe(2);
    expect(r.label).toBe("3rd cousin twice removed");
  });
});

describe("relationship — multipath", () => {
  it("Z is related to ME via both maternal and paternal cousin lines", () => {
    // X is ME's 1st cousin (paternal); Y is ME's 1st cousin (maternal).
    // Z is X & Y's child. The kinship engine returns the closest single label.
    // Both paths yield same result: 1st cousin once removed.
    const r = relationship(multipathTree, "ME", "Z");
    expect(r.kind).toBe("cousin");
    expect(r.degree).toBe(1);
    expect(r.removed).toBe(1);
  });
});
