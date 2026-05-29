import { describe, it, expect } from "vitest";
import { layoutFamilyGraph, CARD_W } from "../treeLayout";
import type { FamilyGraph, KinPerson } from "@/lib/kinship";

function person(id: string): KinPerson {
  return { id, gender: "unknown", displayName: id };
}

/**
 * Big families on BOTH sides — the case that breaks a global dagre pass:
 *   gpa + gma  -> dad, du0..du3     (father + 4 siblings)
 *   mgpa + mgma -> mom, mu0..mu3    (mother + 4 siblings)
 *   dad + mom  -> you
 * dagre centers dad over his 5-sib block and mom over hers, parking both ~640px
 * from "you". The focus-rooted layout must keep both parents adjacent instead.
 */
function bigFamiliesBothSidesGraph(): FamilyGraph {
  const dadSide = ["dad", "du0", "du1", "du2", "du3"];
  const momSide = ["mom", "mu0", "mu1", "mu2", "mu3"];
  return {
    persons: [
      "gpa",
      "gma",
      "mgpa",
      "mgma",
      ...dadSide,
      ...momSide,
      "you",
    ].map(person),
    parentEdges: [
      ...dadSide.flatMap((c) => [
        { childId: c, parentId: "gpa", kind: "biological" as const },
        { childId: c, parentId: "gma", kind: "biological" as const },
      ]),
      ...momSide.flatMap((c) => [
        { childId: c, parentId: "mgpa", kind: "biological" as const },
        { childId: c, parentId: "mgma", kind: "biological" as const },
      ]),
      { childId: "you", parentId: "dad", kind: "biological" },
      { childId: "you", parentId: "mom", kind: "biological" },
    ],
    partnerships: [
      { aId: "gpa", bId: "gma", kind: "marriage", status: "current" },
      { aId: "mgpa", bId: "mgma", kind: "marriage", status: "current" },
      { aId: "dad", bId: "mom", kind: "marriage", status: "current" },
    ],
  };
}

/**
 * grandpa + grandma -> dad, uncle
 * dad + mom -> you
 * (so "you" should see "uncle" in the same layout, and dad/uncle share a row)
 */
function sampleGraph(extra: KinPerson[] = []): FamilyGraph {
  return {
    persons: [
      person("grandpa"),
      person("grandma"),
      person("dad"),
      person("uncle"),
      person("mom"),
      person("you"),
      ...extra,
    ],
    parentEdges: [
      { childId: "dad", parentId: "grandpa", kind: "biological" },
      { childId: "dad", parentId: "grandma", kind: "biological" },
      { childId: "uncle", parentId: "grandpa", kind: "biological" },
      { childId: "uncle", parentId: "grandma", kind: "biological" },
      { childId: "you", parentId: "dad", kind: "biological" },
      { childId: "you", parentId: "mom", kind: "biological" },
    ],
    partnerships: [
      { aId: "grandpa", bId: "grandma", kind: "marriage", status: "current" },
      { aId: "dad", bId: "mom", kind: "marriage", status: "current" },
    ],
  };
}

describe("layoutFamilyGraph", () => {
  it("includes every person as a node", () => {
    const { nodes } = layoutFamilyGraph(sampleGraph());
    const personIds = nodes.filter((n) => n.kind === "person").map((n) => n.id);
    expect(personIds.sort()).toEqual(
      ["dad", "grandma", "grandpa", "mom", "uncle", "you"].sort(),
    );
  });

  it("renders the uncle in the same layout as you (full graph, not a neighborhood)", () => {
    const { nodes } = layoutFamilyGraph(sampleGraph());
    expect(nodes.find((n) => n.id === "uncle")).toBeTruthy();
    expect(nodes.find((n) => n.id === "you")).toBeTruthy();
  });

  it("places dad and uncle on the same generation row, with you below", () => {
    const { nodes } = layoutFamilyGraph(sampleGraph());
    const dad = nodes.find((n) => n.id === "dad")!;
    const uncle = nodes.find((n) => n.id === "uncle")!;
    const you = nodes.find((n) => n.id === "you")!;
    expect(dad.y).toBe(uncle.y);
    expect(you.y).toBeGreaterThan(dad.y);
  });

  it("creates union nodes for parent sets", () => {
    const { nodes } = layoutFamilyGraph(sampleGraph());
    const unions = nodes.filter((n) => n.kind === "union");
    expect(unions.length).toBeGreaterThanOrEqual(2);
  });

  it("includes an edgeless orphan as its own node without overlapping the tree", () => {
    const { nodes } = layoutFamilyGraph(sampleGraph([person("orphan")]));
    const orphan = nodes.find((n) => n.id === "orphan");
    expect(orphan).toBeTruthy();
    // tiled into its own component to the right of the main tree
    const you = nodes.find((n) => n.id === "you")!;
    expect(orphan!.x).not.toBe(you.x);
  });
});

describe("layoutFamilyGraph with a focus", () => {
  const centerX = (n: { x: number; width: number }) => n.x + n.width / 2;

  it("marks every node as related when there is no focus", () => {
    const { nodes } = layoutFamilyGraph(sampleGraph([person("orphan")]));
    expect(nodes.every((n) => n.unrelated === false)).toBe(true);
  });

  it("centers the focused person horizontally on x = 0", () => {
    const { nodes } = layoutFamilyGraph(sampleGraph(), "you");
    const you = nodes.find((n) => n.id === "you")!;
    expect(centerX(you)).toBeCloseTo(0, 5);
  });

  it("re-centers on whichever person is focused", () => {
    const { nodes } = layoutFamilyGraph(sampleGraph(), "grandpa");
    const grandpa = nodes.find((n) => n.id === "grandpa")!;
    expect(centerX(grandpa)).toBeCloseTo(0, 5);
  });

  it("flags nodes outside the focus's component as unrelated", () => {
    const { nodes } = layoutFamilyGraph(sampleGraph([person("orphan")]), "you");
    const you = nodes.find((n) => n.id === "you")!;
    const orphan = nodes.find((n) => n.id === "orphan")!;
    expect(you.unrelated).toBe(false);
    expect(orphan.unrelated).toBe(true);
  });

  it("pushes unrelated components clear of the focus component, on both sides", () => {
    const { nodes } = layoutFamilyGraph(
      sampleGraph([person("orphanA"), person("orphanB")]),
      "you",
    );
    const anchor = nodes.filter((n) => !n.unrelated);
    const anchorMinX = Math.min(...anchor.map((n) => n.x));
    const anchorMaxX = Math.max(...anchor.map((n) => n.x + n.width));
    const orphanA = nodes.find((n) => n.id === "orphanA")!;
    const orphanB = nodes.find((n) => n.id === "orphanB")!;
    // one tiled fully to the right of the anchor, one fully to the left
    const sides = [orphanA, orphanB].map((o) =>
      o.x >= anchorMaxX ? "right" : o.x + o.width <= anchorMinX ? "left" : "overlap",
    );
    expect(sides.sort()).toEqual(["left", "right"]);
  });

  it("falls back to no-focus behavior for an unknown focus id", () => {
    const { nodes } = layoutFamilyGraph(sampleGraph(), "nobody");
    expect(nodes.every((n) => n.unrelated === false)).toBe(true);
    expect(nodes.length).toBeGreaterThan(0);
  });

  describe("immediate kin cluster around the focus", () => {
    const cx = (nodes: { id: string; x: number; width: number }[], id: string) => {
      const n = nodes.find((m) => m.id === id)!;
      return n.x + n.width / 2;
    };

    it("keeps the father adjacent to the focus despite his 4 siblings", () => {
      const { nodes } = layoutFamilyGraph(bigFamiliesBothSidesGraph(), "you");
      const you = cx(nodes, "you");
      // The father is an immediate connection: he must sit within one column
      // of the focus, never dragged out to the centre of his sibling block.
      expect(Math.abs(cx(nodes, "dad") - you)).toBeLessThanOrEqual(CARD_W + 60);
    });

    it("places the immediate father closer than the distant uncles", () => {
      const { nodes } = layoutFamilyGraph(bigFamiliesBothSidesGraph(), "you");
      const you = cx(nodes, "you");
      const dad = Math.abs(cx(nodes, "dad") - you);
      const uncles = ["du0", "du1", "du2", "du3"].map((u) =>
        Math.abs(cx(nodes, u) - you),
      );
      expect(dad).toBeLessThan(Math.min(...uncles));
    });

    it("keeps ancestors above the focus and descendants below", () => {
      const { nodes } = layoutFamilyGraph(bigFamiliesBothSidesGraph(), "you");
      const y = (id: string) => nodes.find((m) => m.id === id)!.y;
      expect(y("dad")).toBeLessThan(y("you"));
      expect(y("gpa")).toBeLessThan(y("dad"));
    });

    it("keeps each grandparent couple side by side", () => {
      const { nodes } = layoutFamilyGraph(bigFamiliesBothSidesGraph(), "you");
      const COL = CARD_W + 60; // one column pitch
      // gpa+gma are a couple; mgpa+mgma are a couple. Each pair sits in
      // adjacent columns (one pitch apart), never scattered.
      expect(Math.abs(cx(nodes, "gpa") - cx(nodes, "gma"))).toBeCloseTo(COL, 5);
      expect(Math.abs(cx(nodes, "mgpa") - cx(nodes, "mgma"))).toBeCloseTo(
        COL,
        5,
      );
    });

    it("does not interleave the maternal and paternal grandparents", () => {
      const { nodes } = layoutFamilyGraph(bigFamiliesBothSidesGraph(), "you");
      const order = ["gpa", "gma", "mgpa", "mgma"]
        .map((id) => ({ id, x: cx(nodes, id) }))
        .sort((a, b) => a.x - b.x)
        .map((o) => o.id);
      // Once sorted left→right, the two paternal grandparents are neighbours
      // and the two maternal grandparents are neighbours (no cross-side mixing).
      expect(Math.abs(order.indexOf("gpa") - order.indexOf("gma"))).toBe(1);
      expect(Math.abs(order.indexOf("mgpa") - order.indexOf("mgma"))).toBe(1);
    });

    it("never overlaps two person cards", () => {
      const { nodes } = layoutFamilyGraph(bigFamiliesBothSidesGraph(), "you");
      const people = nodes.filter((n) => n.kind === "person");
      for (let i = 0; i < people.length; i++) {
        for (let j = i + 1; j < people.length; j++) {
          const a = people[i];
          const b = people[j];
          const overlap =
            a.x < b.x + b.width &&
            b.x < a.x + a.width &&
            a.y < b.y + b.height &&
            b.y < a.y + a.height;
          expect(overlap).toBe(false);
        }
      }
    });
  });
});
