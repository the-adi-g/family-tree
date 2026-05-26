/**
 * One-time setup:
 *  1. Add the owner email to `invited_emails` as admin.
 *  2. If `persons` is empty, insert the owner's seed person row.
 *  3. If a `users` row already exists for the owner email, link it to the
 *     seed person and ensure it's admin.
 *
 * Usage:  pnpm bootstrap
 *
 * Idempotent: safe to run multiple times.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import * as schema from "../src/lib/db/schema";
import { OWNER_EMAIL, OWNER_SEED_PERSON } from "../src/lib/constants";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL ?? OWNER_EMAIL)
    .toLowerCase()
    .trim();

  const sql = postgres(url, { prepare: false, max: 1 });
  const db = drizzle(sql, { schema });

  // 1. invited_emails row
  const existingInvite = await db
    .select()
    .from(schema.invitedEmails)
    .where(eq(schema.invitedEmails.email, email))
    .limit(1);
  if (existingInvite.length === 0) {
    await db
      .insert(schema.invitedEmails)
      .values({ email, role: "admin" });
    console.log(`✓ added ${email} as admin to invited_emails`);
  } else if (existingInvite[0]!.role !== "admin") {
    await db
      .update(schema.invitedEmails)
      .set({ role: "admin" })
      .where(eq(schema.invitedEmails.email, email));
    console.log(`✓ promoted ${email} to admin`);
  } else {
    console.log(`✓ ${email} is already admin (invited_emails unchanged)`);
  }

  // 2. seed person — only if persons table is empty AND we're bootstrapping
  //    the owner (so we don't seed someone else's tree as Aditya).
  const personCount = await db.select().from(schema.persons).limit(1);
  let seedPersonId: string | null = null;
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
    seedPersonId = inserted[0]!.id;
    console.log(
      `✓ seeded owner person: ${OWNER_SEED_PERSON.displayName} (${seedPersonId})`,
    );
  } else if (personCount.length > 0) {
    console.log(`✓ persons table already populated — skipping seed`);
  }

  // 3. If a users row exists for this email, make sure it's admin and linked.
  const user = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);

  if (user.length > 0) {
    const u = user[0]!;
    const updates: Partial<typeof schema.users.$inferInsert> = {};
    if (u.role !== "admin") updates.role = "admin";
    if (!u.personId && seedPersonId) updates.personId = seedPersonId;
    if (Object.keys(updates).length > 0) {
      await db.update(schema.users).set(updates).where(eq(schema.users.id, u.id));
      console.log(`✓ updated existing user row (${Object.keys(updates).join(", ")})`);
    } else {
      console.log(`✓ existing user row is already admin and linked`);
    }
  } else {
    console.log(
      `→ no users row yet for ${email}. Sign in via magic link once;` +
        ` the personId link will be applied automatically on first session.`,
    );
  }

  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
