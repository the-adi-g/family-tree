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
import { LinkExistingForm } from "@/components/person/LinkExistingForm";

type ExistingPerson = ComboboxPerson;
type ParentEdge = "biological" | "adoptive" | "step";
type PartnerStatus = "current" | "former" | "widowed";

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
  const [parentEdge, setParentEdge] = useState<ParentEdge>("biological");
  const [partnerStatus, setPartnerStatus] = useState<PartnerStatus>("current");

  // After a successful create we keep the form on this page so the user can
  // wire up additional existing people in one sitting, instead of bouncing to
  // the tree immediately.
  const [created, setCreated] = useState<{ id: string; name: string } | null>(
    null,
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
              ? {
                  kind: "spouse",
                  existingId: connectId,
                  partnershipStatus: partnerStatus,
                }
              : connectKind === "sibling"
                ? { kind: "sibling", existingId: connectId }
                : connectKind === "parent"
                  ? {
                      kind: "parent",
                      existingId: connectId,
                      parentKind: parentEdge,
                    }
                  : {
                      kind: "child",
                      existingId: connectId,
                      parentKind: parentEdge,
                    };
        }
        const res = await createPersonServer(
          { ...toPersonCore(values), isPlaceholder: false } as never,
          connection,
        );
        if (!res.ok) {
          setErr(res.message);
          return;
        }
        if (forceSeed) {
          // First person in an empty tree — nothing to link to yet.
          router.push(`/?focus=${res.id}`);
          return;
        }
        // Stay on the page so the user can add more links to existing people.
        const name = [values.firstName, values.lastName]
          .filter(Boolean)
          .join(" ");
        setCreated({ id: res.id, name: name || "the new person" });
      } catch (e) {
        setErr(e instanceof Error ? e.message : "save failed");
      } finally {
        savingRef.current = false;
      }
    });
  }

  const selectClass =
    "h-10 px-2 border-b border-rule bg-transparent focus:border-accent focus:outline-none text-[15px]";

  // Step 2: the person exists — let the user wire up more existing people
  // before heading to the tree.
  if (created) {
    return (
      <div className="flex flex-col gap-6 max-w-xl">
        <div className="rounded-[6px] border border-accent/40 bg-surface-elevated px-4 py-3">
          <span className="text-accent">✓ Added {created.name}.</span>{" "}
          <span className="text-foreground-soft text-[14px]">
            Link them to anyone else already in the tree, or finish up.
          </span>
        </div>
        <LinkExistingForm personId={created.id} others={existingPeople} />
        <div className="flex justify-end gap-2 pt-2 border-t border-rule">
          <Button type="button" onClick={() => router.push(`/?focus=${created.id}`)}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-8 max-w-xl">
      {!forceSeed && (
        <section className="flex flex-col gap-4">
          <SectionLabel>Connection</SectionLabel>
          <p className="text-foreground-soft text-[13px]">
            New people must be connected to an existing person in the tree. You
            can link them to more people after saving.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="small-caps">Relation</label>
              <select
                value={connectKind}
                onChange={(e) =>
                  setConnectKind(e.currentTarget.value as ConnectionRequest["kind"])
                }
                className={selectClass}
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
            {(connectKind === "parent" || connectKind === "child") && (
              <div className="flex flex-col gap-1.5">
                <label className="small-caps">Parent type</label>
                <select
                  value={parentEdge}
                  onChange={(e) => setParentEdge(e.currentTarget.value as ParentEdge)}
                  className={selectClass}
                >
                  <option value="biological">biological</option>
                  <option value="adoptive">adoptive</option>
                  <option value="step">step</option>
                </select>
              </div>
            )}
            {connectKind === "spouse" && (
              <div className="flex flex-col gap-1.5">
                <label className="small-caps">Status</label>
                <select
                  value={partnerStatus}
                  onChange={(e) =>
                    setPartnerStatus(e.currentTarget.value as PartnerStatus)
                  }
                  className={selectClass}
                >
                  <option value="current">married</option>
                  <option value="former">divorced / former</option>
                  <option value="widowed">widowed</option>
                </select>
              </div>
            )}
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
