"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db/client";
import { requireSession } from "@/lib/auth/roles";
import {
  createPerson as createPersonAction,
  updatePerson as updatePersonAction,
  deletePerson as deletePersonAction,
  addParentChild as addParentChildAction,
  addPartnership as addPartnershipAction,
  updatePartnership as updatePartnershipAction,
  removeParentChild as removeParentChildAction,
  removePartnership as removePartnershipAction,
  type ConnectionRequest,
  type PersonInput,
} from "@/lib/persons/actions";

function invalidate() {
  revalidatePath("/", "layout");
}

export async function createPersonServer(
  input: PersonInput,
  connection: ConnectionRequest | null,
) {
  const session = await requireSession();
  const result = await createPersonAction(
    db,
    session.user.id,
    input,
    connection,
  );
  invalidate();
  return result;
}

export async function updatePersonServer(
  id: string,
  patch: Partial<PersonInput>,
) {
  const session = await requireSession();
  await updatePersonAction(db, session.user.id, id, patch);
  invalidate();
}

export async function deletePersonServer(id: string) {
  const session = await requireSession();
  await deletePersonAction(db, session.user.id, id);
  invalidate();
}

export async function addParentChildServer(
  childId: string,
  parentId: string,
  kind: "biological" | "adoptive" = "biological",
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
