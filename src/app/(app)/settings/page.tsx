import { requireSession } from "@/lib/auth/roles";
import { db, schema } from "@/lib/db/client";
import { SettingsForm } from "@/components/SettingsForm";

export default async function SettingsPage() {
  const session = await requireSession();
  const persons = await db
    .select({ id: schema.persons.id, displayName: schema.persons.displayName })
    .from(schema.persons)
    .orderBy(schema.persons.displayName);

  return (
    <div className="max-w-[1080px] mx-auto">
      <h1 className="font-display text-[36px] mb-6">Settings</h1>
      <SettingsForm
        email={session.user.email ?? ""}
        currentPersonId={session.user.personId}
        persons={persons}
      />
    </div>
  );
}
