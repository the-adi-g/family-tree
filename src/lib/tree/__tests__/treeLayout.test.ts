import { describe, it, expect } from "vitest";
import { layoutFamilyGraph } from "../treeLayout";
import type { FamilyGraph, KinPerson } from "@/lib/kinship";

function person(id: string): KinPerson {
  return { id, gender: "unknown", displayName: id };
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
});
