"use server";

import { revalidatePath } from "next/cache";
import { db, schema } from "@/lib/db/client";
import { requireAdmin } from "@/lib/auth/roles";
import { eq } from "drizzle-orm";
import { z } from "zod";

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
  const session = await requireAdmin().catch(() => null);
  // requireAdmin used for the admin-link form; for the self-link in /settings
  // we use this looser path that doesn't require admin.
  const s = session ?? (await (await import("@/lib/auth/roles")).requireSession());
  await db.update(schema.users).set({ personId }).where(eq(schema.users.id, s.user.id));
  revalidatePath("/", "layout");
}
