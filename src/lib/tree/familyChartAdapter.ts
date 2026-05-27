import type { FamilyGraph } from "@/lib/kinship";
import type { Person } from "@/lib/db/schema";

/**
 * Shape family-chart expects (mirrors `Datum` from family-chart).
 * `parents` is a flat list (family-chart figures out maternal/paternal from gender).
 */
export interface FamilyChartDatum {
  id: string;
  data: {
    gender: "M" | "F";
    label: string;
    photoUrl: string | null;
    dob: string | null;
    dod: string | null;
    isLiving: boolean;
    isPlaceholder: boolean;
    birthplace: string | null;
    occupation: string | null;
    bio: string | null;
  };
  rels: {
    parents: string[];
    spouses: string[];
    children: string[];
  };
}

function mapGender(g: string): "M" | "F" {
  if (g === "female") return "F";
  return "M";
}

export function toFamilyChartData(
  graph: FamilyGraph,
  personById: Record<string, Person>,
): FamilyChartDatum[] {
  const parentsByChild = new Map<string, string[]>();
  const childrenByParent = new Map<string, string[]>();
  for (const e of graph.parentEdges) {
    const ps = parentsByChild.get(e.childId) ?? [];
    ps.push(e.parentId);
    parentsByChild.set(e.childId, ps);
    const cs = childrenByParent.get(e.parentId) ?? [];
    cs.push(e.childId);
    childrenByParent.set(e.parentId, cs);
  }

  const spousesById = new Map<string, string[]>();
  for (const e of graph.partnerships) {
    const a = spousesById.get(e.aId) ?? [];
    a.push(e.bId);
    spousesById.set(e.aId, a);
    const b = spousesById.get(e.bId) ?? [];
    b.push(e.aId);
    spousesById.set(e.bId, b);
  }

  return graph.persons.map<FamilyChartDatum>((p) => {
    const row = personById[p.id];
    return {
      id: p.id,
      data: {
        gender: mapGender(p.gender),
        label: row?.displayName ?? p.displayName ?? p.firstName ?? "Unknown",
        photoUrl: row?.photoUrl ?? null,
        dob: row?.dob ?? null,
        dod: row?.dod ?? null,
        isLiving: row?.isLiving ?? true,
        isPlaceholder: row?.isPlaceholder ?? false,
        birthplace: row?.birthplace ?? null,
        occupation: row?.occupation ?? null,
        bio: row?.bio ?? null,
      },
      rels: {
        parents: parentsByChild.get(p.id) ?? [],
        spouses: spousesById.get(p.id) ?? [],
        children: childrenByParent.get(p.id) ?? [],
      },
    };
  });
}
