/**
 * Idempotent local setup. Always:
 *   1. Adds the owner email to `invited_emails` as admin.
 *   2. Seeds the owner's person row (Aditya) if `persons` is empty.
 *   3. If a `users` row exists for the owner email, marks it admin + links
 *      it to Aditya.
 *
 * In dev (NODE_ENV !== "production") OR when SEED_DEMO_FAMILY=1, also seeds
 * the illustrative DEMO_FAMILY around Aditya — role-labeled fake people for
 * UI testing. Skipped in prod by default.
 *
 * Usage:  pnpm bootstrap
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import * as schema from "../src/lib/db/schema";
import {
  OWNER_EMAIL,
  OWNER_SEED_PERSON,
  DEMO_FAMILY,
  DEMO_FAMILY_PARENT_EDGES,
  DEMO_FAMILY_PARTNERSHIPS,
  type DemoPersonKey,
} from "../src/lib/constants";

function canonical(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL ?? OWNER_EMAIL)
    .toLowerCase()
    .trim();
  const seedDemo =
    process.env.NODE_ENV !== "production" ||
    process.env.SEED_DEMO_FAMILY === "1";

  const sql = postgres(url, { prepare: false, max: 1 });
  const db = drizzle(sql, { schema });

  // 1. invited_emails row
  const existingInvite = await db
    .select()
    .from(schema.invitedEmails)
    .where(eq(schema.invitedEmails.email, email))
    .limit(1);
  if (existingInvite.length === 0) {
    await db.insert(schema.invitedEmails).values({ email, role: "admin" });
    console.log(`✓ added ${email} as admin to invited_emails`);
  } else if (existingInvite[0]!.role !== "admin") {
    await db
      .update(schema.invitedEmails)
      .set({ role: "admin" })
      .where(eq(schema.invitedEmails.email, email));
    console.log(`✓ promoted ${email} to admin`);
  } else {
    console.log(`✓ ${email} is already admin`);
  }

  // 2. Seed Aditya (always) — only when persons is empty.
  const personCount = await db.select().from(schema.persons).limit(1);
  let selfId: string | null = null;
  if (personCount.length === 0 && email === OWNER_EMAIL) {
    const inserted = await db
      .insert(schema.persons)
      .values({
        firstName: OWNER_SEED_PERSON.firstName,
        lastName: OWNER_SEED_PERSON.lastName,
        displayName: OWNER_SEED_PERSON.displayName,
        gender: OWNER_SEED_PERSON.gender,
        dob: OWNER_SEED_PERSON.dob,
        isLiving: OWNER_SEED_PERSON.isLiving,
      })
      .returning({ id: schema.persons.id });
    selfId = inserted[0]!.id;
    console.log(`✓ seeded owner: ${OWNER_SEED_PERSON.displayName}`);

    // 2a. Demo family (dev only)
    if (seedDemo) {
      const idByKey: Record<DemoPersonKey, string> = { self: selfId } as never;
      for (const p of DEMO_FAMILY) {
        const ins = await db
          .insert(schema.persons)
          .values({
            firstName: p.displayName,
            lastName: "",
            displayName: p.displayName,
            gender: p.gender,
            isLiving: true,
          })
          .returning({ id: schema.persons.id });
        idByKey[p.key] = ins[0]!.id;
      }
      console.log(`✓ seeded ${DEMO_FAMILY.length} demo persons (dev)`);

      for (const e of DEMO_FAMILY_PARENT_EDGES) {
        await db.insert(schema.parentChild).values({
          childId: idByKey[e.child]!,
          parentId: idByKey[e.parent]!,
          kind: e.kind ?? "biological",
        });
      }
      console.log(`✓ wired ${DEMO_FAMILY_PARENT_EDGES.length} parent_child edges`);

      for (const p of DEMO_FAMILY_PARTNERSHIPS) {
        const [a, b] = canonical(idByKey[p.a]!, idByKey[p.b]!);
        await db.insert(schema.partnerships).values({
          personAId: a,
          personBId: b,
          kind: p.kind ?? "marriage",
          status: p.status ?? "current",
        });
      }
      console.log(`✓ wired ${DEMO_FAMILY_PARTNERSHIPS.length} partnership(s)`);
    } else {
      console.log(`→ skipping demo family (NODE_ENV=production and SEED_DEMO_FAMILY!=1)`);
    }
  } else if (personCount.length > 0) {
    console.log(`✓ persons table already populated — skipping seed`);
  }

  // 3. Link user row to Aditya (admin + personId)
  const user = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (user.length > 0) {
    const u = user[0]!;
    const aditya = await db
      .select()
      .from(schema.persons)
      .where(eq(schema.persons.firstName, OWNER_SEED_PERSON.firstName))
      .limit(1);
    const adityaId = aditya[0]?.id ?? null;

    const updates: Partial<typeof schema.users.$inferInsert> = {};
    if (u.role !== "admin") updates.role = "admin";
    if (!u.personId && adityaId) updates.personId = adityaId;
    if (Object.keys(updates).length > 0) {
      await db.update(schema.users).set(updates).where(eq(schema.users.id, u.id));
      console.log(`✓ updated user row (${Object.keys(updates).join(", ")})`);
    } else {
      console.log(`✓ existing user row is admin and linked`);
    }
  } else {
    console.log(
      `→ no users row yet for ${email}. Sign in once and the link will be applied automatically.`,
    );
  }

  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
