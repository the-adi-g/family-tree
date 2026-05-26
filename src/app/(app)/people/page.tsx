import { SectionLabel } from "@/components/design/Label";

export default function PeopleDirectory() {
  return (
    <div>
      <h1 className="font-display text-[36px] mb-6">Directory</h1>
      <SectionLabel>Everyone</SectionLabel>
      <p className="text-foreground-soft text-[15px] max-w-xl">
        An alphabetical list of every person in the archive will appear here.
        Implementation lands in Phase 8 of the plan.
      </p>
    </div>
  );
}
