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
