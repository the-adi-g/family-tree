import { requireSession } from "@/lib/auth/roles";
import { getFullGraph } from "@/lib/db/queries";
import { GraphCanvas, type CanvasMeta } from "@/components/tree/GraphCanvas";

export default async function TreePage({
  searchParams,
}: {
  searchParams: Promise<{ focus?: string }>;
}) {
  const session = await requireSession();
  const sp = await searchParams;
  const { graph, personById } = await getFullGraph();

  if (graph.persons.length === 0) {
    return (
      <div>
        <h1 className="font-display text-[36px] mb-3">Tree</h1>
        <p className="text-foreground-soft">
          No one is in the archive yet. Add the first person to begin.
        </p>
      </div>
    );
  }

  const meta: CanvasMeta = {};
  for (const p of graph.persons) {
    const row = personById[p.id]!;
    meta[p.id] = {
      displayName: row.displayName,
      photoUrl: row.photoUrl,
      dob: row.dob,
      dod: row.dod,
      isLiving: row.isLiving,
      isPlaceholder: row.isPlaceholder,
    };
  }

  const focusId =
    sp.focus && meta[sp.focus]
      ? sp.focus
      : session.user.personId && meta[session.user.personId]
        ? session.user.personId
        : graph.persons[0]!.id;

  return (
    <div>
      <h1 className="font-display text-[36px] mb-6">Tree</h1>
      <GraphCanvas graph={graph} meta={meta} initialFocusId={focusId} />
    </div>
  );
}
