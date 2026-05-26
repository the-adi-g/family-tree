import { SectionLabel } from "@/components/design/Label";

export default function SettingsPage() {
  return (
    <div>
      <h1 className="font-display text-[36px] mb-6">Settings</h1>
      <SectionLabel>Your account</SectionLabel>
      <p className="text-foreground-soft text-[15px] max-w-xl">
        Link your account to a person node, adjust theme, etc. Lands in Phase
        12 of the plan.
      </p>
    </div>
  );
}
