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
    .map((p) => ({ id: p.id, displayName: personById[p.id]!.displayName }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  return (
    <div>
      <h1 className="font-display text-[36px] mb-2">Compare</h1>
      <p className="text-foreground-soft mb-8 text-[15px] max-w-xl">
        Pick any two people in the archive and see exactly how they&apos;re
        related — and the path through the family that connects them.
      </p>
      <ComparePanel graph={graph} people={people} initialA={sp.a} initialB={sp.b} />
    </div>
  );
}
