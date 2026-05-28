"use server";

import { revalidatePath } from "next/cache";
import { db, schema } from "@/lib/db/client";
import { requireAdmin, requireSession } from "@/lib/auth/roles";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { logInfo } from "@/lib/log";

const emailSchema = z.string().email().transform((s) => s.toLowerCase().trim());

export async function inviteEmail(email: string, role: "admin" | "viewer") {
  const session = await requireAdmin();
  const parsed = emailSchema.parse(email);
  await db
    .insert(schema.invitedEmails)
    .values({ email: parsed, role, invitedBy: session.user.id })
    .onConflictDoUpdate({
      target: schema.invitedEmails.email,
      set: { role, invitedBy: session.user.id },
    });
  await db.insert(schema.auditLog).values({
    actorUserId: session.user.id,
    entityType: "invited_email",
    action: "create",
    diff: { email: parsed, role },
  });
  logInfo("admin", "invited email", { email: parsed, role, by: session.user.id });
  revalidatePath("/admin");
}

export async function revokeInvite(email: string) {
  const session = await requireAdmin();
  const parsed = emailSchema.parse(email);
  // Remove the invite
  await db.delete(schema.invitedEmails).where(eq(schema.invitedEmails.email, parsed));
  // Find any user with that email and kill their sessions
  const u = (await db.select().from(schema.users).where(eq(schema.users.email, parsed)).limit(1))[0];
  if (u) {
    await db.delete(schema.sessions).where(eq(schema.sessions.userId, u.id));
  }
  await db.insert(schema.auditLog).values({
    actorUserId: session.user.id,
    entityType: "invited_email",
    action: "delete",
    diff: { email: parsed },
  });
  logInfo("admin", "revoked invite", {
    email: parsed,
    killedSessions: !!u,
    by: session.user.id,
  });
  revalidatePath("/admin");
}

export async function linkUserToPerson(userId: string, personId: string | null) {
  const session = await requireAdmin();
  await db.update(schema.users).set({ personId }).where(eq(schema.users.id, userId));
  await db.insert(schema.auditLog).values({
    actorUserId: session.user.id,
    entityType: "user",
    entityId: userId,
    action: "update",
    diff: { personId },
  });
  revalidatePath("/admin");
  revalidatePath("/settings");
}

export async function linkOwnPerson(personId: string) {
  const session = await requireSession();
  await db
    .update(schema.users)
    .set({ personId })
    .where(eq(schema.users.id, session.user.id));
  revalidatePath("/", "layout");
}

export async function approveAccessRequest(
  email: string,
  role: "admin" | "viewer",
) {
  const session = await requireAdmin();
  const parsed = emailSchema.parse(email);
  await db
    .insert(schema.invitedEmails)
    .values({ email: parsed, role, invitedBy: session.user.id })
    .onConflictDoUpdate({
      target: schema.invitedEmails.email,
      set: { role, invitedBy: session.user.id },
    });
  await db.delete(schema.accessRequests).where(eq(schema.accessRequests.email, parsed));
  await db.insert(schema.auditLog).values({
    actorUserId: session.user.id,
    entityType: "access_request",
    action: "update",
    diff: { email: parsed, approvedAs: role },
  });
  logInfo("admin", "approved access request", {
    email: parsed,
    role,
    by: session.user.id,
  });
  revalidatePath("/admin");
}

export async function denyAccessRequest(email: string) {
  const session = await requireAdmin();
  const parsed = emailSchema.parse(email);
  await db.delete(schema.accessRequests).where(eq(schema.accessRequests.email, parsed));
  await db.insert(schema.auditLog).values({
    actorUserId: session.user.id,
    entityType: "access_request",
    action: "delete",
    diff: { email: parsed },
  });
  logInfo("admin", "denied access request", { email: parsed, by: session.user.id });
  revalidatePath("/admin");
}
