import { requireSession } from "@/lib/auth/roles";
import { AddPersonForm } from "@/components/person/AddPersonForm";
import { db, schema } from "@/lib/db/client";

export default async function NewPersonPage({
  searchParams,
}: {
  searchParams: Promise<{ connect?: string; kind?: string }>;
}) {
  await requireSession();
  const sp = await searchParams;
  const all = await db
    .select({
      id: schema.persons.id,
      displayName: schema.persons.displayName,
      firstName: schema.persons.firstName,
      lastName: schema.persons.lastName,
      nickname: schema.persons.nickname,
      maidenName: schema.persons.maidenName,
      dob: schema.persons.dob,
      dod: schema.persons.dod,
      photoUrl: schema.persons.photoUrl,
    })
    .from(schema.persons)
    .orderBy(schema.persons.displayName);

  const isSeed = all.length === 0;
  const validKinds = ["parent", "child", "spouse", "sibling"] as const;
  const prefillKind = validKinds.includes(sp.kind as never)
    ? (sp.kind as (typeof validKinds)[number])
    : undefined;

  return (
    <div className="max-w-[1080px] mx-auto">
      <h1 className="font-display text-[36px] mb-2">Add a person</h1>
      {isSeed && (
        <p className="text-foreground-soft mb-6 max-w-xl text-[15px]">
          The archive is empty. This first person becomes the seed of the tree.
        </p>
      )}
      <AddPersonForm
        existingPeople={all}
        prefillConnect={sp.connect}
        prefillKind={prefillKind}
        forceSeed={isSeed}
      />
    </div>
  );
}
