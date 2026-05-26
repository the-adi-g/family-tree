import { db, schema } from "./client";
import { eq, sql, and, or } from "drizzle-orm";
import type {
  FamilyGraph,
  KinPerson,
  ParentEdge,
  PartnerEdge,
} from "@/lib/kinship";

/**
 * Fetch the full family graph in one shot. At ~200 people this is well under
 * 100 KB of JSON and is the foundation for client-side kinship calculation.
 */
export async function getFullGraph(): Promise<{
  graph: FamilyGraph;
  personById: Record<string, typeof schema.persons.$inferSelect>;
  partnerships: Array<typeof schema.partnerships.$inferSelect>;
  parentChild: Array<typeof schema.parentChild.$inferSelect>;
}> {
  const [persons, parentChild, partnerships] = await Promise.all([
    db.select().from(schema.persons),
    db.select().from(schema.parentChild),
    db.select().from(schema.partnerships),
  ]);

  const graph: FamilyGraph = {
    persons: persons.map<KinPerson>((p) => ({
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName ?? "",
      displayName: p.displayName,
      gender: p.gender,
      isPlaceholder: p.isPlaceholder,
    })),
    parentEdges: parentChild.map<ParentEdge>((e) => ({
      childId: e.childId,
      parentId: e.parentId,
      kind: e.kind,
    })),
    partnerships: partnerships.map<PartnerEdge>((e) => ({
      aId: e.personAId,
      bId: e.personBId,
      kind: e.kind,
      status: e.status,
    })),
  };

  const personById: Record<string, typeof schema.persons.$inferSelect> = {};
  for (const p of persons) personById[p.id] = p;

  return { graph, personById, partnerships, parentChild };
}

export async function getPerson(id: string) {
  const rows = await db
    .select()
    .from(schema.persons)
    .where(eq(schema.persons.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function countPersons() {
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.persons);
  return rows[0]?.count ?? 0;
}

export { eq, sql, and, or };
