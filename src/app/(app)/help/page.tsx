import { requireSession } from "@/lib/auth/roles";
import { SectionLabel } from "@/components/design/Label";
import { CONTACT_URL } from "@/lib/constants";

export const metadata = {
  title: "Help — Khaandaan",
};

function Step({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="font-display text-[18px] tracking-tight">{title}</h3>
      <div className="text-[14px] text-foreground-soft leading-relaxed">
        {children}
      </div>
    </div>
  );
}

export default async function HelpPage() {
  await requireSession();

  return (
    <div className="max-w-[760px] mx-auto pb-16">
      <h1 className="font-display text-[36px] mb-4">Help</h1>
      <div className="mb-10 max-w-xl flex flex-col gap-3">
        <p className="font-display text-[19px] leading-relaxed text-foreground">
          I made this website because it was impossible to remember how
          I&apos;m related to everyone — and now I can open it at weddings and
          avoid making a faux pas.
        </p>
        <p className="text-foreground-soft text-[15px] leading-relaxed">
          Khaandaan is a living family archive. Here&apos;s how to find your way
          around, add relatives, and read the relationships between people.
        </p>
      </div>

      <div className="flex flex-col gap-12">
        <section className="flex flex-col gap-4">
          <SectionLabel>Navigating the tree</SectionLabel>
          <Step title="Move around">
            Drag anywhere to pan, scroll or pinch to zoom. The controls in the
            corner reset and re-fit the view.
          </Step>
          <Step title="Re-centre on anyone">
            Click a person&apos;s card to make them the centre of the tree.
            Everyone re-arranges around them, with their closest relatives
            nearest and more distant branches dimmed and pushed to the sides.
          </Step>
          <Step title="See how two people are related">
            Click one card, then <strong>Shift-click</strong> another. A banner
            shows the exact relationship (e.g. &ldquo;first cousin once
            removed&rdquo;) and the chain that connects them. The{" "}
            <strong>Compare</strong> page does the same thing with a full
            breakdown.
          </Step>
          <Step title="Open the full profile">
            Use the ↗ icon on a card to open someone&apos;s details, where you
            can edit them or add relatives.
          </Step>
        </section>

        <section className="flex flex-col gap-4">
          <SectionLabel>Adding people</SectionLabel>
          <Step title="Add a new person">
            Use <strong>+ Add person</strong>. Everyone (except the very first
            person in an empty tree) must connect to someone already in the
            archive — pick the relation (parent, child, spouse, sibling) and who
            they connect to.
          </Step>
          <Step title="Link to several people at once">
            After saving, you stay on the page so you can keep linking the new
            person to others already in the tree — add as many connections as
            you like, then press <strong>Done</strong>.
          </Step>
          <Step title="Adoption, step and divorced relationships">
            When connecting a parent or child you can mark the link as{" "}
            <strong>biological</strong>, <strong>adoptive</strong> or{" "}
            <strong>step</strong>. When connecting a spouse you can mark it{" "}
            <strong>married</strong>, <strong>divorced / former</strong> or{" "}
            <strong>widowed</strong>. The same options appear under &ldquo;Link
            to an existing person&rdquo; on a profile and in the edit panel.
          </Step>
          <Step title="Link existing people">
            On a profile or in the edit panel, &ldquo;Link to an existing
            person&rdquo; wires two people together without creating a duplicate
            — handy when a relative is already in the archive.
          </Step>
        </section>

        <section className="flex flex-col gap-4">
          <SectionLabel>Editing &amp; removing</SectionLabel>
          <Step title="Edit a person">
            Open a profile and press <strong>Edit</strong> to change names,
            dates, photo and notes. The edit panel also lets you link the person
            to others.
          </Step>
          <Step title="Placeholders">
            A placeholder is a stand-in for someone unknown (for example, to
            link siblings who share a parent you haven&apos;t recorded yet).
            Give it a real name and uncheck &ldquo;placeholder&rdquo; to turn it
            into a full person.
          </Step>
          <Step title="Deleting">
            You can delete a person unless doing so would disconnect others from
            the tree — in that case, reconnect them first.
          </Step>
        </section>

        <section className="flex flex-col gap-4">
          <SectionLabel>Settings</SectionLabel>
          <Step title="Tell us who you are">
            In <strong>Settings</strong>, link your account to your own person
            in the tree. That&apos;s how the app knows which card is &ldquo;you&rdquo;.
          </Step>
        </section>

        <section className="rounded-[8px] border border-rule bg-surface-elevated px-5 py-4">
          <SectionLabel>A note on accuracy</SectionLabel>
          <p className="text-[14px] text-foreground-soft leading-relaxed mt-2">
            This is an evolving project, and there may be errors — both in the
            data and in how relationships are calculated. If you spot something
            wrong, or have a suggestion or feature request, please reach out to
            Aditya and it&apos;ll get fixed.
          </p>
          <a
            href={CONTACT_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 mt-3 text-[14px] text-accent hover:text-accent-hover underline-offset-2 hover:underline"
          >
            Contact Aditya <span aria-hidden>↗</span>
          </a>
        </section>
      </div>
    </div>
  );
}
