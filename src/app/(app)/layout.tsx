import { TopBar } from "@/components/layout/TopBar";
import { Sidebar } from "@/components/layout/Sidebar";
import { requireSession } from "@/lib/auth/roles";
import { getFullGraph } from "@/lib/db/queries";
import { CommandK } from "@/components/search/CommandK";
import { CONTACT_URL } from "@/lib/constants";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  const isAdmin = session.user.role === "admin";

  // Load the graph once per request for the search palette and downstream
  // children that might need it. At ~200 nodes this is fine to recompute.
  const { graph, personById } = await getFullGraph();
  const people = graph.persons.map((p) => {
    const row = personById[p.id];
    return {
      ...p,
      dob: row?.dob ?? null,
      dod: row?.dod ?? null,
      photoUrl: row?.photoUrl ?? null,
      nickname: row?.nickname ?? null,
      maidenName: row?.maidenName ?? null,
    };
  });

  return (
    // Fixed-height app shell: the viewport never scrolls; only <main> scrolls
    // internally, so the tree page fills the screen exactly.
    <div className="h-[100dvh] overflow-hidden flex flex-col">
      <TopBar userEmail={session.user.email ?? null} isAdmin={isAdmin} />
      <CommandK
        graph={graph}
        meId={session.user.personId}
        people={people}
      />
      <div className="flex-1 flex w-full min-h-0">
        <Sidebar isAdmin={isAdmin} />
        <main className="flex-1 min-w-0 overflow-y-auto px-6 py-6 page-fade">
          {children}
        </main>
      </div>
      <footer className="border-t border-rule shrink-0">
        <div className="px-6 py-2.5 flex items-center justify-between text-[12px] text-foreground-faint">
          <span className="tabular">Khaandaan — a private family archive</span>
          <a
            href={CONTACT_URL}
            target="_blank"
            rel="noreferrer"
            className="text-accent hover:text-accent-hover whitespace-nowrap"
          >
            Contact Aditya ↗
          </a>
        </div>
      </footer>
    </div>
  );
}
