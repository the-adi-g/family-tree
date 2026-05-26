import { requireSession } from "@/lib/auth/roles";
import { countPersons, getFullGraph, getPerson } from "@/lib/db/queries";
import { PersonDetail } from "@/components/person/PersonDetail";
import { Card } from "@/components/design/Card";
import { Button } from "@/components/design/Button";
import { SectionLabel } from "@/components/design/Label";
import Link from "next/link";

export default async function HomePage() {
  const session = await requireSession();
  const total = await countPersons();

  // Empty database — prompt to seed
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

  // Person-centered home: show the user's own node
  const isAdmin = session.user.role === "admin";
  const meId = session.user.personId;

  if (!meId) {
    return (
      <div className="flex flex-col gap-10 max-w-2xl">
        <header className="flex flex-col gap-3">
          <span className="small-caps">Welcome</span>
          <h1 className="font-display text-[44px] leading-[1.05] tracking-tight">
            Pick which person is <em className="italic font-light">you</em>.
          </h1>
          <p className="text-foreground-soft text-[16px] leading-relaxed">
            Your account isn&apos;t linked to a person in the tree yet. Link it
            so the archive can show you live relationship labels.
          </p>
        </header>
        <Card className="p-6">
          <Link href="/settings">
            <Button>Link your account</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const me = await getPerson(meId);
  if (!me) {
    return (
      <div className="max-w-xl">
        <SectionLabel>Account link broken</SectionLabel>
        <p className="text-foreground-soft">
          Your linked person has been deleted. Update your settings to relink.
        </p>
        <Link href="/settings" className="text-accent mt-3 inline-block">
          Open settings →
        </Link>
      </div>
    );
  }
  const { graph } = await getFullGraph();
  return (
    <PersonDetail
      person={me}
      graph={graph}
      meId={meId}
      isAdmin={isAdmin}
    />
  );
}
