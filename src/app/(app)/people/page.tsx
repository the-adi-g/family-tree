import { requireSession } from "@/lib/auth/roles";
import { getFullGraph } from "@/lib/db/queries";
import { PeopleDirectory } from "@/components/person/PeopleDirectory";

export default async function PeoplePage() {
  const session = await requireSession();
  const { graph, personById } = await getFullGraph();
  const rows = graph.persons
    .map((p) => {
      const row = personById[p.id]!;
      return {
        id: p.id,
        displayName: row.displayName,
        firstName: row.firstName,
        lastName: row.lastName,
        nickname: row.nickname,
        maidenName: row.maidenName,
        dob: row.dob,
        dod: row.dod,
        isLiving: row.isLiving,
        isPlaceholder: row.isPlaceholder,
        photoUrl: row.photoUrl,
        birthplace: row.birthplace,
        occupation: row.occupation,
        bio: row.bio,
        updatedAt: row.updatedAt.toISOString(),
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  return (
    <div className="max-w-[1080px] mx-auto">
      <h1 className="font-display text-[36px] mb-2">Directory</h1>
      <p className="text-foreground-soft mb-8 text-[15px]">
        {rows.length} {rows.length === 1 ? "person" : "people"} in the archive.
      </p>
      <PeopleDirectory
        rows={rows}
        graph={graph}
        meId={session.user.personId}
      />
    </div>
  );
}
