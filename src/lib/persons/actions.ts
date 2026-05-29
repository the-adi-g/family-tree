import { and, eq, or, sql, inArray } from "drizzle-orm";
import { z } from "zod";
import * as schema from "@/lib/db/schema";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { ExtractTablesWithRelations } from "drizzle-orm";

/**
 * Structural type covering both the production postgres-js driver and the
 * test-only pglite driver. Actions are dialect-agnostic.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = PgDatabase<PgQueryResultHKT, any, ExtractTablesWithRelations<any>>;

/* ─────────────── Validation schemas ─────────────── */

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")
  .optional()
  .nullable();

const personInputShape = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().max(100).default(""),
  maidenName: z.string().max(100).nullable().optional(),
  nickname: z.string().max(100).nullable().optional(),
  gender: z.enum(["male", "female", "other", "unknown"]).default("unknown"),
  dob: dateString,
  dod: dateString,
  isLiving: z.boolean().default(true),
  isPlaceholder: z.boolean().default(false),
  photoUrl: z.string().url().nullable().optional(),
  birthplace: z.string().max(200).nullable().optional(),
  occupation: z.string().max(200).nullable().optional(),
  bio: z.string().max(5000).nullable().optional(),
});

export const personInput = personInputShape.refine(
  (d) => !(d.dod && d.isLiving),
  "Cannot be marked living with a date of death",
);

export type PersonInput = z.infer<typeof personInput>;
export const personInputPartial = personInputShape.partial();

export type ParentEdgeKind = "biological" | "adoptive" | "step";
export type PartnershipStatusValue = "current" | "former" | "widowed";

export type ConnectionRequest =
  | {
      kind: "parent";
      existingId: string; // the new person is a parent of existingId
      parentKind?: ParentEdgeKind;
    }
  | {
      kind: "child";
      existingId: string; // the new person is a child of existingId
      parentKind?: ParentEdgeKind;
    }
  | {
      kind: "spouse";
      existingId: string;
      partnershipKind?: "marriage" | "partnership";
      partnershipStatus?: PartnershipStatusValue;
    }
  | {
      kind: "sibling";
      existingId: string;
    };

/* ─────────────── Helpers ─────────────── */

function displayNameFor(input: PersonInput): string {
  const parts = [input.firstName, input.lastName].filter(Boolean).join(" ");
  if (input.nickname) return `${parts} "${input.nickname}"`;
  return parts;
}

function canonical(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

async function logAudit(
  db: Db,
  actorId: string | null,
  entityType: string,
  entityId: string | null,
  action: "create" | "update" | "delete",
  diff: unknown,
) {
  await db.insert(schema.auditLog).values({
    actorUserId: actorId,
    entityType,
    entityId,
    action,
    diff: diff as never,
  });
}

/* ─────────────── Reachability / connectivity invariant ─────────────── */

/**
 * Returns true if removing the given parent_child edges and partnership edges
 * would leave every person still reachable from the designated root.
 * Reachability traverses parent_child (both directions) and partnerships.
 */
async function isStillConnected(
  db: Db,
  removeParentChildIds: string[] = [],
  removePartnershipIds: string[] = [],
  excludePersonIds: string[] = [],
): Promise<{ ok: true } | { ok: false; orphaned: string[] }> {
  const persons = await db.select({ id: schema.persons.id }).from(schema.persons);
  const personIds = persons.map((p) => p.id).filter((id) => !excludePersonIds.includes(id));
  if (personIds.length === 0) return { ok: true };

  const parentEdges = await db
    .select({ id: schema.parentChild.id, c: schema.parentChild.childId, p: schema.parentChild.parentId })
    .from(schema.parentChild);
  const partnerEdges = await db
    .select({ id: schema.partnerships.id, a: schema.partnerships.personAId, b: schema.partnerships.personBId })
    .from(schema.partnerships);

  const removedPC = new Set(removeParentChildIds);
  const removedPart = new Set(removePartnershipIds);
  const excluded = new Set(excludePersonIds);

  const adj = new Map<string, Set<string>>();
  for (const id of personIds) adj.set(id, new Set());

  for (const e of parentEdges) {
    if (removedPC.has(e.id)) continue;
    if (excluded.has(e.c) || excluded.has(e.p)) continue;
    adj.get(e.c)?.add(e.p);
    adj.get(e.p)?.add(e.c);
  }
  for (const e of partnerEdges) {
    if (removedPart.has(e.id)) continue;
    if (excluded.has(e.a) || excluded.has(e.b)) continue;
    adj.get(e.a)?.add(e.b);
    adj.get(e.b)?.add(e.a);
  }

  const root = personIds[0]!;
  const visited = new Set<string>([root]);
  const queue = [root];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const next of adj.get(cur) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      queue.push(next);
    }
  }
  const orphaned = personIds.filter((id) => !visited.has(id));
  return orphaned.length === 0
    ? { ok: true }
    : { ok: false, orphaned };
}

/* ─────────────── Public actions ─────────────── */

export class ActionError extends Error {
  constructor(message: string, public code: string = "INVALID") {
    super(message);
  }
}

export async function createPerson(
  db: Db,
  actorId: string | null,
  rawInput: unknown,
  connection: ConnectionRequest | null,
): Promise<{ id: string }> {
  const input = personInput.parse(rawInput);

  const personCount = (
    await db.select({ id: schema.persons.id }).from(schema.persons).limit(1)
  ).length;

  if (personCount === 0) {
    if (connection) {
      throw new ActionError(
        "Database is empty; first person must be added without a connection",
        "EMPTY_DB",
      );
    }
  } else if (!connection) {
    throw new ActionError(
      "A connection to an existing person is required",
      "MISSING_CONNECTION",
    );
  }

  if (connection) {
    const existing = await db
      .select()
      .from(schema.persons)
      .where(eq(schema.persons.id, connection.existingId))
      .limit(1);
    if (existing.length === 0) {
      throw new ActionError("Connected person does not exist", "NOT_FOUND");
    }
  }

  // Insert the person and wire its connection atomically: a failure anywhere
  // (e.g. a bad edge) must roll back the person too, so we never strand an
  // orphan that shows in the directory but not the tree.
  const newId = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(schema.persons)
      .values({
        firstName: input.firstName,
        lastName: input.lastName ?? "",
        displayName: displayNameFor(input),
        maidenName: input.maidenName ?? null,
        nickname: input.nickname ?? null,
        gender: input.gender,
        dob: input.dob ?? null,
        dod: input.dod ?? null,
        isLiving: input.isLiving,
        isPlaceholder: input.isPlaceholder,
        photoUrl: input.photoUrl ?? null,
        birthplace: input.birthplace ?? null,
        occupation: input.occupation ?? null,
        bio: input.bio ?? null,
        createdBy: actorId,
      })
      .returning({ id: schema.persons.id });

    const id = inserted[0]!.id;

    // Wire the requested connection
    if (connection) {
      switch (connection.kind) {
        case "parent": {
          await tx.insert(schema.parentChild).values({
            childId: connection.existingId,
            parentId: id,
            kind: connection.parentKind ?? "biological",
          });
          break;
        }
        case "child": {
          await tx.insert(schema.parentChild).values({
            childId: id,
            parentId: connection.existingId,
            kind: connection.parentKind ?? "biological",
          });
          break;
        }
        case "spouse": {
          const [a, b] = canonical(connection.existingId, id);
          await tx.insert(schema.partnerships).values({
            personAId: a,
            personBId: b,
            kind: connection.partnershipKind ?? "marriage",
            status: connection.partnershipStatus ?? "current",
          });
          break;
        }
        case "sibling": {
          // Find existing person's parents
          const parents = await tx
            .select({ parentId: schema.parentChild.parentId })
            .from(schema.parentChild)
            .where(eq(schema.parentChild.childId, connection.existingId));

          if (parents.length === 0) {
            // Create a placeholder parent and attach both as children of it
            const ph = await tx
              .insert(schema.persons)
              .values({
                firstName: "Unknown",
                lastName: "",
                displayName: "Unknown Parent",
                gender: "unknown",
                isLiving: false,
                isPlaceholder: true,
                createdBy: actorId,
              })
              .returning({ id: schema.persons.id });
            const phId = ph[0]!.id;
            await tx
              .insert(schema.parentChild)
              .values({ childId: connection.existingId, parentId: phId });
            await tx
              .insert(schema.parentChild)
              .values({ childId: id, parentId: phId });
            await logAudit(tx, actorId, "person", phId, "create", {
              placeholder: true,
              reason: "sibling placeholder",
            });
          } else {
            for (const { parentId } of parents) {
              await tx
                .insert(schema.parentChild)
                .values({ childId: id, parentId });
            }
          }
          break;
        }
      }
    }

    await logAudit(tx, actorId, "person", id, "create", { ...input });
    return id;
  });

  return { id: newId };
}

export async function updatePerson(
  db: Db,
  actorId: string | null,
  id: string,
  rawPatch: unknown,
  expectedUpdatedAt?: string | null,
): Promise<void> {
  const patch = personInputPartial.parse(rawPatch);
  const existing = (
    await db.select().from(schema.persons).where(eq(schema.persons.id, id)).limit(1)
  )[0];
  if (!existing) throw new ActionError("Person not found", "NOT_FOUND");

  // Optimistic concurrency: if the caller loaded the record at a known
  // updatedAt and it has since changed, refuse to overwrite a newer edit.
  if (
    expectedUpdatedAt &&
    existing.updatedAt.getTime() !== new Date(expectedUpdatedAt).getTime()
  ) {
    throw new ActionError(
      "This person was changed by someone else. Reload and try again.",
      "CONFLICT",
    );
  }

  const next = { ...existing, ...patch };
  const updates: Partial<typeof schema.persons.$inferInsert> = {
    ...patch,
    displayName:
      patch.firstName !== undefined ||
      patch.lastName !== undefined ||
      patch.nickname !== undefined
        ? displayNameFor({
            ...existing,
            ...patch,
            firstName: patch.firstName ?? existing.firstName,
            lastName: patch.lastName ?? existing.lastName ?? "",
          } as PersonInput)
        : undefined,
    updatedAt: new Date(),
  };
  // Strip undefined
  for (const k of Object.keys(updates)) {
    if ((updates as Record<string, unknown>)[k] === undefined) {
      delete (updates as Record<string, unknown>)[k];
    }
  }

  await db.update(schema.persons).set(updates).where(eq(schema.persons.id, id));
  await logAudit(db, actorId, "person", id, "update", { before: existing, after: next });
}

export async function deletePerson(
  db: Db,
  actorId: string | null,
  id: string,
): Promise<void> {
  const existing = (
    await db.select().from(schema.persons).where(eq(schema.persons.id, id)).limit(1)
  )[0];
  if (!existing) throw new ActionError("Person not found", "NOT_FOUND");

  // Collect this person's edges for cascade preview
  const ownPC = await db
    .select({ id: schema.parentChild.id })
    .from(schema.parentChild)
    .where(
      or(eq(schema.parentChild.childId, id), eq(schema.parentChild.parentId, id)),
    );
  const ownPart = await db
    .select({ id: schema.partnerships.id })
    .from(schema.partnerships)
    .where(
      or(
        eq(schema.partnerships.personAId, id),
        eq(schema.partnerships.personBId, id),
      ),
    );

  const check = await isStillConnected(
    db,
    ownPC.map((e) => e.id),
    ownPart.map((e) => e.id),
    [id],
  );
  if (!check.ok) {
    const names = (
      await db
        .select({ id: schema.persons.id, name: schema.persons.displayName })
        .from(schema.persons)
        .where(inArray(schema.persons.id, check.orphaned))
    ).map((r) => r.name);
    throw new ActionError(
      `Deleting ${existing.displayName} would disconnect ${names.join(", ")} from the tree. Reconnect them first, or edit this person instead of deleting.`,
      "WOULD_ORPHAN",
    );
  }

  await db.delete(schema.persons).where(eq(schema.persons.id, id));
  await logAudit(db, actorId, "person", id, "delete", { ...existing });
}

/* ─────────────── Relationship CRUD ─────────────── */

export async function addParentChild(
  db: Db,
  actorId: string | null,
  childId: string,
  parentId: string,
  kind: ParentEdgeKind = "biological",
): Promise<{ id: string }> {
  if (childId === parentId) throw new ActionError("Cannot self-parent");
  const inserted = await db
    .insert(schema.parentChild)
    .values({ childId, parentId, kind })
    .returning({ id: schema.parentChild.id });
  await logAudit(db, actorId, "parent_child", inserted[0]!.id, "create", {
    childId,
    parentId,
    kind,
  });
  return { id: inserted[0]!.id };
}

export async function addPartnership(
  db: Db,
  actorId: string | null,
  personA: string,
  personB: string,
  opts: {
    kind?: "marriage" | "partnership";
    status?: "current" | "former" | "widowed";
    startDate?: string | null;
    endDate?: string | null;
  } = {},
): Promise<{ id: string }> {
  if (personA === personB) throw new ActionError("Cannot self-partner");
  const [a, b] = canonical(personA, personB);
  const inserted = await db
    .insert(schema.partnerships)
    .values({
      personAId: a,
      personBId: b,
      kind: opts.kind ?? "marriage",
      status: opts.status ?? "current",
      startDate: opts.startDate ?? null,
      endDate: opts.endDate ?? null,
    })
    .returning({ id: schema.partnerships.id });
  await logAudit(db, actorId, "partnership", inserted[0]!.id, "create", {
    personAId: a,
    personBId: b,
    ...opts,
  });
  return { id: inserted[0]!.id };
}

export async function updatePartnership(
  db: Db,
  actorId: string | null,
  id: string,
  patch: {
    kind?: "marriage" | "partnership";
    status?: "current" | "former" | "widowed";
    startDate?: string | null;
    endDate?: string | null;
  },
): Promise<void> {
  const before = (
    await db
      .select()
      .from(schema.partnerships)
      .where(eq(schema.partnerships.id, id))
      .limit(1)
  )[0];
  if (!before) throw new ActionError("Partnership not found", "NOT_FOUND");
  await db.update(schema.partnerships).set(patch).where(eq(schema.partnerships.id, id));
  await logAudit(db, actorId, "partnership", id, "update", { before, patch });
}

export async function removeParentChild(
  db: Db,
  actorId: string | null,
  id: string,
): Promise<void> {
  const before = (
    await db
      .select()
      .from(schema.parentChild)
      .where(eq(schema.parentChild.id, id))
      .limit(1)
  )[0];
  if (!before) throw new ActionError("Edge not found", "NOT_FOUND");
  const check = await isStillConnected(db, [id], []);
  if (!check.ok) {
    throw new ActionError(
      `Removal would orphan: ${check.orphaned.join(", ")}`,
      "WOULD_ORPHAN",
    );
  }
  await db.delete(schema.parentChild).where(eq(schema.parentChild.id, id));
  await logAudit(db, actorId, "parent_child", id, "delete", { ...before });
}

export async function removePartnership(
  db: Db,
  actorId: string | null,
  id: string,
): Promise<void> {
  const before = (
    await db
      .select()
      .from(schema.partnerships)
      .where(eq(schema.partnerships.id, id))
      .limit(1)
  )[0];
  if (!before) throw new ActionError("Partnership not found", "NOT_FOUND");
  const check = await isStillConnected(db, [], [id]);
  if (!check.ok) {
    throw new ActionError(
      `Removal would orphan: ${check.orphaned.join(", ")}`,
      "WOULD_ORPHAN",
    );
  }
  await db.delete(schema.partnerships).where(eq(schema.partnerships.id, id));
  await logAudit(db, actorId, "partnership", id, "delete", { ...before });
}

/* ─────────────── Re-export for convenience ─────────────── */
export { and, eq, sql };
