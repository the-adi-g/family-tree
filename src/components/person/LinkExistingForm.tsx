"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SectionLabel } from "@/components/design/Label";
import { Button } from "@/components/design/Button";
import {
  addParentChildServer,
  addPartnershipServer,
} from "@/app/actions/person";
import {
  PersonCombobox,
  type ComboboxPerson,
} from "@/components/person/PersonCombobox";

type Other = ComboboxPerson;
type Kind = "parent" | "child" | "spouse";

export function LinkExistingForm({
  personId,
  others,
}: {
  personId: string;
  others: Other[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [otherId, setOtherId] = useState("");
  const [kind, setKind] = useState<Kind>("spouse");
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!otherId) {
      setErr("Pick a person.");
      return;
    }
    // The form reads "This person is [kind] of [other]":
    //   spouse: partnership(this, other)
    //   parent: this is parent of other  → addParentChild(child=other, parent=this)
    //   child : this is child of other   → addParentChild(child=this, parent=other)
    start(async () => {
      try {
        if (kind === "spouse") {
          await addPartnershipServer(personId, otherId, {
            kind: "marriage",
            status: "current",
          });
        } else if (kind === "parent") {
          await addParentChildServer(otherId, personId, "biological");
        } else {
          await addParentChildServer(personId, otherId, "biological");
        }
        setSaved(true);
        setOtherId("");
        router.refresh();
        setTimeout(() => setSaved(false), 1800);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "link failed");
      }
    });
  }

  if (others.length === 0) {
    return null;
  }

  return (
    <section className="border-t border-rule pt-6">
      <SectionLabel>Link to an existing person</SectionLabel>
      <p className="text-foreground-soft text-[13px] mb-3">
        Already have, say, this person&apos;s mother in the archive? Wire them
        up without creating a duplicate.
      </p>
      <form
        onSubmit={onSubmit}
        className="flex flex-wrap items-end gap-3 text-[13px]"
      >
        <span className="text-foreground-soft self-center">This person is</span>
        <div className="flex flex-col gap-1">
          <select
            value={kind}
            onChange={(e) => setKind(e.currentTarget.value as Kind)}
            className="h-9 px-2 bg-transparent border-b border-rule focus:border-accent focus:outline-none text-[14px]"
          >
            <option value="spouse">spouse</option>
            <option value="parent">parent</option>
            <option value="child">child</option>
          </select>
        </div>
        <span className="text-foreground-soft self-center">of</span>
        <div className="flex flex-col gap-1 min-w-[260px]">
          <PersonCombobox
            people={others}
            value={otherId || null}
            onChange={(v) => setOtherId(v ?? "")}
            placeholder="— pick a person —"
          />
        </div>
        <Button type="submit" size="sm" disabled={pending || !otherId}>
          {pending ? "Linking…" : "Link"}
        </Button>
        {saved && <span className="text-accent text-[12px]">✓ linked</span>}
        {err && <span className="text-accent text-[12px]">{err}</span>}
      </form>
    </section>
  );
}
