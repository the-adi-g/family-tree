import { TopBar } from "@/components/layout/TopBar";
import { Sidebar } from "@/components/layout/Sidebar";
import { requireSession } from "@/lib/auth/roles";
import { getFullGraph } from "@/lib/db/queries";
import { CommandK } from "@/components/search/CommandK";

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
    <div className="flex-1 flex flex-col min-h-screen">
      <TopBar userEmail={session.user.email ?? null} />
      <CommandK
        graph={graph}
        meId={session.user.personId}
        people={people}
      />
      <div className="flex-1 max-w-[1180px] w-full mx-auto px-6 flex gap-8">
        <Sidebar isAdmin={isAdmin} />
        <main className="flex-1 py-10 page-fade">{children}</main>
      </div>
      <footer className="border-t border-rule mt-12">
        <div className="max-w-[1180px] mx-auto px-6 py-5 flex items-center justify-between text-[12px] text-foreground-faint">
          <span className="tabular">A private family archive</span>
          <span>
            Issues or need access?{" "}
            <a
              href="mailto:owner@example.com"
              className="text-accent hover:text-accent-hover"
            >
              owner@example.com
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
