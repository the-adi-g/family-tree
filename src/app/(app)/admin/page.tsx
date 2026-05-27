import { requireAdmin } from "@/lib/auth/roles";
import { db, schema } from "@/lib/db/client";
import { desc } from "drizzle-orm";
import { AdminTabs } from "@/components/admin/AdminTabs";

export default async function AdminPage() {
  await requireAdmin();

  const [invites, users, persons, log, pending] = await Promise.all([
    db.select().from(schema.invitedEmails).orderBy(desc(schema.invitedEmails.invitedAt)),
    db
      .select({
        id: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        role: schema.users.role,
        personId: schema.users.personId,
        emailVerified: schema.users.emailVerified,
      })
      .from(schema.users),
    db
      .select({ id: schema.persons.id, displayName: schema.persons.displayName })
      .from(schema.persons)
      .orderBy(schema.persons.displayName),
    db
      .select()
      .from(schema.auditLog)
      .orderBy(desc(schema.auditLog.at))
      .limit(100),
    db
      .select()
      .from(schema.accessRequests)
      .orderBy(desc(schema.accessRequests.requestedAt)),
  ]);

  return (
    <div className="max-w-[1080px] mx-auto">
      <h1 className="font-display text-[36px] mb-6">Admin</h1>
      <AdminTabs
        invites={invites.map((i) => ({
          ...i,
          invitedAt: i.invitedAt.toISOString(),
        }))}
        users={users.map((u) => ({
          ...u,
          emailVerified: u.emailVerified?.toISOString() ?? null,
        }))}
        persons={persons}
        log={log.map((l) => ({
          ...l,
          at: l.at.toISOString(),
          diff: l.diff as unknown,
        }))}
        pending={pending.map((p) => ({
          ...p,
          requestedAt: p.requestedAt.toISOString(),
        }))}
      />
    </div>
  );
}
