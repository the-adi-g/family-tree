import { requireSession } from "@/lib/auth/roles";
import { countPersons, getFullGraph } from "@/lib/db/queries";
import { FamilyGraphCanvas } from "@/components/tree/FamilyGraphCanvas";
import { TreeFilterBar } from "@/components/tree/TreeFilterBar";
import { filterFromSearchParams } from "@/lib/filters/personFilter";
import { Card } from "@/components/design/Card";
import { Button } from "@/components/design/Button";
import { OWNER_SEED_PERSON } from "@/lib/constants";
import Link from "next/link";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession();
  const total = await countPersons();

  if (total === 0) {
    return (
      <div className="flex flex-col gap-10 max-w-2xl">
        <header className="flex flex-col gap-3">
          <span className="small-caps">Welcome</span>
          <h1
            className="font-display text-[56px] leading-[1.04] tracking-tight"
            style={{ fontVariationSettings: "'opsz' 144, 'SOFT' 50" }}
          >
            <span className="italic font-light">An empty</span> archive.
          </h1>
          <p className="text-foreground-soft text-[16px] leading-relaxed">
            The first person you add becomes the seed of the tree — usually
            yourself. Everyone else connects through this person.
          </p>
        </header>
        <Card className="p-6">
          <Link href="/person/new">
            <Button size="lg">Add the first person</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const { graph, personById } = await getFullGraph();
  const sp = await searchParams;
  const filter = filterFromSearchParams(sp);

  // Center priority: an explicit ?focus → the logged-in user ("you") → the
  // owner (Aditya) → first person. Never an arbitrary/unordered node.
  const requestedFocus = typeof sp.focus === "string" ? sp.focus : undefined;
  const ownerId = graph.persons.find(
    (p) =>
      p.firstName === OWNER_SEED_PERSON.firstName &&
      (p.lastName ?? "") === OWNER_SEED_PERSON.lastName,
  )?.id;
  const focusId =
    requestedFocus && personById[requestedFocus]
      ? requestedFocus
      : session.user.personId && personById[session.user.personId]
        ? session.user.personId
        : ownerId ?? graph.persons[0]!.id;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h1 className="font-display text-[36px] tracking-tight">Your family</h1>
        <span className="text-[13px] text-foreground-soft tabular">
          {total} {total === 1 ? "person" : "people"}
        </span>
      </div>
      <TreeFilterBar />
      <FamilyGraphCanvas
        graph={graph}
        personById={personById}
        initialFocusId={focusId}
        filter={filter}
      />
    </div>
  );
}
