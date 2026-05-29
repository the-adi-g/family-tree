"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db/client";
import { requireSession } from "@/lib/auth/roles";
import { logError, errMessage } from "@/lib/log";
import {
  createPerson as createPersonAction,
  updatePerson as updatePersonAction,
  deletePerson as deletePersonAction,
  addParentChild as addParentChildAction,
  addPartnership as addPartnershipAction,
  updatePartnership as updatePartnershipAction,
  removeParentChild as removeParentChildAction,
  removePartnership as removePartnershipAction,
  ActionError,
  type ConnectionRequest,
  type PersonInput,
} from "@/lib/persons/actions";

/**
 * Known, user-facing failures are returned (not thrown) so their messages
 * survive Next.js's production error masking. Unknown errors are rethrown.
 */
export type ActionFailure = { ok: false; code: string; message: string };

function invalidate() {
  revalidatePath("/", "layout");
}

/**
 * Log a failed mutation and convert a known `ActionError` into a returnable
 * failure (so its message survives Next's prod error masking). Unknown errors
 * are rethrown for the framework to handle.
 */
function fail(
  scope: string,
  ctx: Record<string, unknown>,
  e: unknown,
): ActionFailure {
  logError(scope, "failed", { ...ctx, error: errMessage(e) });
  if (e instanceof ActionError) {
    return { ok: false, code: e.code, message: e.message };
  }
  throw e;
}

export async function createPersonServer(
  input: PersonInput,
  connection: ConnectionRequest | null,
): Promise<{ ok: true; id: string } | ActionFailure> {
  const session = await requireSession();
  let result;
  try {
    result = await createPersonAction(db, session.user.id, input, connection);
  } catch (e) {
    return fail("createPerson", {
      actor: session.user.id,
      connection: connection?.kind ?? null,
    }, e);
  }
  invalidate();
  return { ok: true, id: result.id };
}

export async function updatePersonServer(
  id: string,
  patch: Partial<PersonInput>,
  expectedUpdatedAt?: string | null,
): Promise<{ ok: true } | ActionFailure> {
  const session = await requireSession();
  try {
    await updatePersonAction(db, session.user.id, id, patch, expectedUpdatedAt);
  } catch (e) {
    return fail("updatePerson", { personId: id, actor: session.user.id }, e);
  }
  invalidate();
  return { ok: true };
}

export async function deletePersonServer(
  id: string,
): Promise<{ ok: true } | ActionFailure> {
  const session = await requireSession();
  try {
    await deletePersonAction(db, session.user.id, id);
  } catch (e) {
    return fail("deletePerson", { personId: id, actor: session.user.id }, e);
  }
  invalidate();
  return { ok: true };
}

export async function addParentChildServer(
  childId: string,
  parentId: string,
  kind: "biological" | "adoptive" | "step" = "biological",
) {
  const session = await requireSession();
  const r = await addParentChildAction(db, session.user.id, childId, parentId, kind);
  invalidate();
  return r;
}

export interface PartnershipOptions {
  kind?: "marriage" | "partnership";
  status?: "current" | "former" | "widowed";
  startDate?: string | null;
  endDate?: string | null;
}

export async function addPartnershipServer(
  a: string,
  b: string,
  opts: PartnershipOptions = {},
) {
  const session = await requireSession();
  const r = await addPartnershipAction(db, session.user.id, a, b, opts);
  invalidate();
  return r;
}

export async function updatePartnershipServer(
  id: string,
  patch: PartnershipOptions,
) {
  const session = await requireSession();
  await updatePartnershipAction(db, session.user.id, id, patch);
  invalidate();
}

export async function removeParentChildServer(id: string) {
  const session = await requireSession();
  await removeParentChildAction(db, session.user.id, id);
  invalidate();
}

export async function removePartnershipServer(id: string) {
  const session = await requireSession();
  await removePartnershipAction(db, session.user.id, id);
  invalidate();
}
