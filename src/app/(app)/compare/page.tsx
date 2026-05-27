import { requireSession } from "@/lib/auth/roles";
import { getFullGraph } from "@/lib/db/queries";
import { ComparePanel } from "@/components/person/ComparePanel";

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  await requireSession();
  const sp = await searchParams;
  const { graph, personById } = await getFullGraph();
  const people = graph.persons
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
        photoUrl: row.photoUrl,
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  return (
    <div className="max-w-[1080px] mx-auto">
      <h1 className="font-display text-[36px] mb-2">Compare</h1>
      <p className="text-foreground-soft mb-8 text-[15px] max-w-xl">
        Pick any two people in the archive and see exactly how they&apos;re
        related — and the path through the family that connects them.
      </p>
      <ComparePanel graph={graph} people={people} initialA={sp.a} initialB={sp.b} />
    </div>
  );
}
