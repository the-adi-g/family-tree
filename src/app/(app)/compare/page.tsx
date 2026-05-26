import { SectionLabel } from "@/components/design/Label";

export default function ComparePage() {
  return (
    <div>
      <h1 className="font-display text-[36px] mb-6">Compare</h1>
      <SectionLabel>Find a relationship</SectionLabel>
      <p className="text-foreground-soft text-[15px] max-w-xl">
        Pick any two people and see exactly how they&apos;re related. The
        kinship engine is built (Phase 3); the UI lands in Phase 10.
      </p>
    </div>
  );
}
