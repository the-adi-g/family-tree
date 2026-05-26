import { SectionLabel } from "@/components/design/Label";

export default function TreePage() {
  return (
    <div>
      <h1 className="font-display text-[36px] mb-6">Tree</h1>
      <SectionLabel>Visual graph</SectionLabel>
      <p className="text-foreground-soft text-[15px] max-w-xl">
        The interactive family graph will live here. Implementation lands in
        Phase 9 of the plan.
      </p>
    </div>
  );
}
