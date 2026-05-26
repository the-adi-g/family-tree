/**
 * One-time script to seed the first admin into `invited_emails`.
 *
 * Usage:
 *   BOOTSTRAP_ADMIN_EMAIL=you@example.com pnpm bootstrap
 *
 * Idempotent — running again with the same email is a no-op (or upgrades the
 * existing row to admin).
 */
import "dotenv/config";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import * as schema from "../src/lib/db/schema";

async function main() {
  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL ?? "")
    .toLowerCase()
    .trim();
  if (!email) {
    console.error("BOOTSTRAP_ADMIN_EMAIL is not set.");
    process.exit(1);
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const sql = postgres(url, { prepare: false, max: 1 });
  const db = drizzle(sql, { schema });

  const existing = await db
    .select()
    .from(schema.invitedEmails)
    .where(eq(schema.invitedEmails.email, email))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(schema.invitedEmails).values({
      email,
      role: "admin",
    });
    console.log(`✓ added ${email} as admin to invited_emails`);
  } else if (existing[0]!.role !== "admin") {
    await db
      .update(schema.invitedEmails)
      .set({ role: "admin" })
      .where(eq(schema.invitedEmails.email, email));
    console.log(`✓ promoted ${email} to admin`);
  } else {
    console.log(`✓ ${email} is already an admin (no change)`);
  }

  // Also upgrade an existing user row, if any.
  const user = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, email))
    .limit(1);
  if (user.length > 0 && user[0]!.role !== "admin") {
    await db
      .update(schema.users)
      .set({ role: "admin" })
      .where(eq(schema.users.id, user[0]!.id));
    console.log(`✓ updated existing user row to admin`);
  }

  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
