import { notFound } from "next/navigation";
import { getFullGraph, getPerson } from "@/lib/db/queries";
import { PersonDetail } from "@/components/person/PersonDetail";
import { requireSession } from "@/lib/auth/roles";

export default async function PersonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireSession();
  const person = await getPerson(id);
  if (!person) notFound();
  const { graph } = await getFullGraph();

  return (
    <div className="max-w-[1080px] mx-auto">
      <PersonDetail
        person={person}
        graph={graph}
        meId={session.user.personId}
        isAdmin={session.user.role === "admin"}
      />
    </div>
  );
}
