"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/design/Button";
import { SectionLabel } from "@/components/design/Label";
import { createPersonServer } from "@/app/actions/person";
import type { ConnectionRequest } from "@/lib/persons/actions";
import {
  PersonCombobox,
  type ComboboxPerson,
} from "@/components/person/PersonCombobox";
import {
  PersonFields,
  toPersonCore,
  emptyPersonFields,
  type PersonFieldValues,
} from "@/components/person/PersonFields";

type ExistingPerson = ComboboxPerson;

export function AddPersonForm({
  existingPeople,
  prefillConnect,
  prefillKind,
  forceSeed = false,
}: {
  existingPeople: ExistingPerson[];
  prefillConnect?: string;
  prefillKind?: ConnectionRequest["kind"];
  /** When true, no connection picker — this is the empty-DB seed. */
  forceSeed?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const savingRef = useRef(false);

  const [connectId, setConnectId] = useState(prefillConnect ?? "");
  const [connectKind, setConnectKind] = useState<ConnectionRequest["kind"]>(
    prefillKind ?? "child",
  );

  const [values, setValues] = useState<PersonFieldValues>(emptyPersonFields);
  const set = <K extends keyof PersonFieldValues>(
    key: K,
    value: PersonFieldValues[K],
  ) => setValues((v) => ({ ...v, [key]: value }));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (savingRef.current) return;
    savingRef.current = true;
    start(async () => {
      try {
        let connection: ConnectionRequest | null = null;
        if (!forceSeed) {
          if (!connectId) {
            setErr("Pick someone this person is connected to.");
            return;
          }
          connection =
            connectKind === "spouse"
              ? { kind: "spouse", existingId: connectId }
              : connectKind === "sibling"
                ? { kind: "sibling", existingId: connectId }
                : connectKind === "parent"
                  ? { kind: "parent", existingId: connectId }
                  : { kind: "child", existingId: connectId };
        }
        const res = await createPersonServer(
          { ...toPersonCore(values), isPlaceholder: false } as never,
          connection,
        );
        if (!res.ok) {
          setErr(res.message);
          return;
        }
        // Land on the tree centered on the person we just added.
        router.push(`/?focus=${res.id}`);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "save failed");
      } finally {
        savingRef.current = false;
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-8 max-w-xl">
      {!forceSeed && (
        <section className="flex flex-col gap-4">
          <SectionLabel>Connection</SectionLabel>
          <p className="text-foreground-soft text-[13px]">
            New people must be connected to an existing person in the tree.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="small-caps">Relation</label>
              <select
                value={connectKind}
                onChange={(e) =>
                  setConnectKind(e.currentTarget.value as ConnectionRequest["kind"])
                }
                className="h-10 px-2 border-b border-rule bg-transparent focus:border-accent focus:outline-none text-[15px]"
              >
                <option value="parent">is parent of</option>
                <option value="child">is child of</option>
                <option value="spouse">is spouse of</option>
                <option value="sibling">is sibling of</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="small-caps">Existing person</label>
              <PersonCombobox
                people={existingPeople}
                value={connectId || null}
                onChange={(v) => setConnectId(v ?? "")}
                placeholder="— pick —"
              />
            </div>
          </div>
        </section>
      )}

      <PersonFields values={values} set={set} />

      {err && <div className="text-accent text-sm">{err}</div>}

      <div className="flex justify-end gap-2 sticky bottom-0 bg-background/80 backdrop-blur-sm py-4 -mx-2 px-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.back()}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
