import { db, schema } from "./client";

/**
 * Fetch the full family graph in one shot. At ~200 people this is well under
 * 100 KB of JSON and is the foundation for client-side kinship calculation.
 */
export async function getFullGraph() {
  const [persons, parentChild, partnerships] = await Promise.all([
    db.select().from(schema.persons),
    db.select().from(schema.parentChild),
    db.select().from(schema.partnerships),
  ]);
  return { persons, parentChild, partnerships };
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

// re-export commonly used helpers so callers don't need a second import
import { eq, sql } from "drizzle-orm";
export { eq, sql };
