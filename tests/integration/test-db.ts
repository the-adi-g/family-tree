import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/lib/db/schema";
import fs from "node:fs";
import path from "node:path";

/**
 * Creates a fresh in-memory Postgres (via pglite) for each test, applies the
 * full schema, and returns a Drizzle client typed identically to production.
 */
export async function makeTestDb() {
  const client = new PGlite();
  // Wait for ready
  await client.waitReady;

  // Apply the generated migration
  const migrationsDir = path.resolve(__dirname, "../../drizzle");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const f of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, f), "utf8");
    // drizzle-kit splits statements with --> statement-breakpoint
    const statements = sql
      .split(/-->\s*statement-breakpoint/g)
      .map((s) => s.trim())
      .filter(Boolean);
    for (const stmt of statements) {
      await client.exec(stmt);
    }
  }

  const db = drizzle(client, { schema });
  return { db, client, schema };
}
