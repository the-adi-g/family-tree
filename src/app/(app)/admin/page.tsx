import { SectionLabel } from "@/components/design/Label";
import { requireAdmin } from "@/lib/auth/roles";

export default async function AdminPage() {
  await requireAdmin();
  return (
    <div>
      <h1 className="font-display text-[36px] mb-6">Admin</h1>
      <SectionLabel>Invitations, audit log, account links</SectionLabel>
      <p className="text-foreground-soft text-[15px] max-w-xl">
        Admin-only. Lands in Phase 11 of the plan.
      </p>
    </div>
  );
}
