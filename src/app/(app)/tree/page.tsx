import { requireSession } from "@/lib/auth/roles";
import { getFullGraph } from "@/lib/db/queries";
import { FamilyChartCanvas } from "@/components/tree/FamilyChartCanvas";
import { TreeFilterBar } from "@/components/tree/TreeFilterBar";
import { filterFromSearchParams } from "@/lib/filters/personFilter";

export default async function TreePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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

  const focusRaw = sp.focus;
  const focusParam = Array.isArray(focusRaw) ? focusRaw[0] : focusRaw;
  const focusId =
    focusParam && personById[focusParam]
      ? focusParam
      : session.user.personId && personById[session.user.personId]
        ? session.user.personId
        : graph.persons[0]!.id;

  const filter = filterFromSearchParams(sp);

  return (
    <div className="flex flex-col gap-3">
      <h1 className="font-display text-[36px]">Tree</h1>
      <TreeFilterBar />
      <FamilyChartCanvas
        graph={graph}
        personById={personById}
        initialFocusId={focusId}
        filter={filter}
      />
    </div>
  );
}
