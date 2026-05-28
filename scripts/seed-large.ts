/**
 * Dev-only: seed a large placeholder family for testing the tree at scale.
 *
 * Adds ~100 placeholder people named A, B, C … Z, AA, AB … spread across several
 * generations hanging under the owner (Aditya), so the whole set is one
 * connected tree. Exercises varied relationships: biological + adoptive parent
 * edges, marriages and partnerships, and current/former/widowed statuses.
 * Siblings fall out naturally from shared parents.
 *
 * Idempotent: every generated person is tagged (bio = "seed:large") and cleared
 * on re-run, so you can run it repeatedly. Run AFTER `pnpm bootstrap`.
 *
 * Usage:  pnpm seed:large
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import * as schema from "../src/lib/db/schema";
import { OWNER_SEED_PERSON } from "../src/lib/constants";

const TARGET = 100;
const MARKER = "seed:large";
const MAX_GENERATIONS = 7;

/** 0 -> "A", 25 -> "Z", 26 -> "AA", … */
function labelFor(n: number): string {
  let s = "";
  n += 1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function canonical(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }
  const sql = postgres(url, { prepare: false, max: 1 });
  const db = drizzle(sql, { schema });

  // Clear any previous large-seed (edges cascade via FK).
  const cleared = await db
    .delete(schema.persons)
    .where(eq(schema.persons.bio, MARKER))
    .returning({ id: schema.persons.id });
  if (cleared.length) console.log(`✓ cleared ${cleared.length} previously seeded placeholders`);

  // Anchor on the owner if present, else the first person.
  const anchor =
    (
      await db
        .select()
        .from(schema.persons)
        .where(eq(schema.persons.firstName, OWNER_SEED_PERSON.firstName))
        .limit(1)
    )[0] ?? (await db.select().from(schema.persons).limit(1))[0];
  if (!anchor) {
    console.error("No persons exist yet — run `pnpm bootstrap` first.");
    process.exit(1);
  }

  let labelN = 0;
  let i = 0; // running index, drives deterministic variation
  const ids: string[] = [];

  async function create(gender: "male" | "female"): Promise<string> {
    const label = labelFor(labelN++);
    const r = await db
      .insert(schema.persons)
      .values({
        firstName: label,
        lastName: "",
        displayName: label,
        gender,
        isLiving: true,
        isPlaceholder: true,
        bio: MARKER,
      })
      .returning({ id: schema.persons.id });
    ids.push(r[0]!.id);
    return r[0]!.id;
  }

  const pc = (
    childId: string,
    parentId: string,
    kind: "biological" | "adoptive",
  ) => db.insert(schema.parentChild).values({ childId, parentId, kind });

  const part = (
    a: string,
    b: string,
    kind: "marriage" | "partnership",
    status: "current" | "former" | "widowed",
  ) => {
    const [x, y] = canonical(a, b);
    return db
      .insert(schema.partnerships)
      .values({ personAId: x, personBId: y, kind, status });
  };

  // Founder couple, hung under the anchor so everything stays connected.
  const founder = await create("male");
  await pc(founder, anchor.id, "biological");
  const founderSpouse = await create("female");
  await part(founder, founderSpouse, "marriage", "current");

  let couples: Array<[string, string]> = [[founder, founderSpouse]];
  let gen = 0;
  while (couples.length && ids.length < TARGET && gen < MAX_GENERATIONS) {
    const next: Array<[string, string]> = [];
    for (const [p1, p2] of couples) {
      if (ids.length >= TARGET) break;
      const kids = 2 + (i % 2); // 2 or 3
      for (let k = 0; k < kids && ids.length < TARGET; k++) {
        i++;
        const kid = await create(i % 2 ? "female" : "male");
        await pc(kid, p1, "biological");
        // sprinkle adoptive second-parent edges
        await pc(kid, p2, i % 9 === 0 ? "adoptive" : "biological");
        // marry ~70% of kids, with varied kind/status
        if (i % 10 < 7 && ids.length < TARGET) {
          const spouse = await create(i % 2 ? "male" : "female");
          const kind = i % 5 === 0 ? "partnership" : "marriage";
          const status =
            i % 6 === 4 ? "former" : i % 6 === 5 ? "widowed" : "current";
          await part(kid, spouse, kind, status);
          next.push([kid, spouse]);
        }
      }
    }
    couples = next;
    gen++;
  }

  console.log(
    `✓ seeded ${ids.length} placeholder people across ${gen} generations under ${anchor.displayName}`,
  );
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
