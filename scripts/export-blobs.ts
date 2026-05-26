/**
 * Manual backup script.
 *
 * Writes a timestamped folder containing:
 *   - blobs/*  (every photo from Vercel Blob)
 *   - persons.json, parent_child.json, partnerships.json, invited_emails.json,
 *     users.json, audit_log.json (full table dumps as JSON)
 *
 * Usage:  pnpm export-blobs
 *
 * Requires DATABASE_URL and BLOB_READ_WRITE_TOKEN in the environment.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
import fs from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { list } from "@vercel/blob";
import * as schema from "../src/lib/db/schema";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const root = path.resolve(process.cwd(), "exports", stamp);
  await fs.mkdir(root, { recursive: true });
  await fs.mkdir(path.join(root, "blobs"), { recursive: true });
  console.log(`→ exporting to ${root}`);

  // 1. DB dump (as JSON files; pg_dump is also fine but JSON is portable)
  const sql = postgres(url, { prepare: false, max: 1 });
  const db = drizzle(sql, { schema });

  const tables = [
    ["persons", schema.persons],
    ["parent_child", schema.parentChild],
    ["partnerships", schema.partnerships],
    ["users", schema.users],
    ["invited_emails", schema.invitedEmails],
    ["audit_log", schema.auditLog],
  ] as const;

  for (const [name, table] of tables) {
    const rows = await db.select().from(table);
    await fs.writeFile(
      path.join(root, `${name}.json`),
      JSON.stringify(rows, null, 2),
    );
    console.log(`  ✓ ${name}.json (${rows.length} rows)`);
  }
  await sql.end();

  // 2. Blobs (skip if no token)
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.log("→ skipping blobs: BLOB_READ_WRITE_TOKEN not set");
    return;
  }
  let cursor: string | undefined = undefined;
  let count = 0;
  do {
    const result: Awaited<ReturnType<typeof list>> = await list({
      cursor,
      limit: 1000,
    });
    for (const blob of result.blobs) {
      const localPath = path.join(
        root,
        "blobs",
        blob.pathname.replace(/\//g, "_"),
      );
      const res = await fetch(blob.url);
      if (!res.ok) {
        console.warn(`  ✗ ${blob.pathname} (${res.status})`);
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      await fs.writeFile(localPath, buf);
      count++;
    }
    cursor = result.cursor;
  } while (cursor);
  console.log(`  ✓ ${count} blob(s)`);
  console.log("→ done");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
