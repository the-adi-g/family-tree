"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { indexGraph, type FamilyGraph } from "@/lib/kinship";
import type { Person } from "@/lib/db/schema";
import { Modal } from "@/components/design/Modal";
import { Button } from "@/components/design/Button";
import { SectionLabel } from "@/components/design/Label";
import {
  PersonEditForm,
  type EditablePerson,
} from "@/components/person/PersonEditForm";
import { DeletePersonControl } from "@/components/person/DeletePersonControl";
import { LinkExistingForm } from "@/components/person/LinkExistingForm";

interface Props {
  personId: string | null;
  personById: Record<string, Person>;
  graph: FamilyGraph;
  onClose: () => void;
}

export function PersonModal({ personId, personById, graph, onClose }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const open = !!personId;
  const person = personId ? personById[personId] : undefined;

  function close() {
    setEditing(false);
    onClose();
  }

  function goToAddRelative(kind: "parent" | "child" | "spouse" | "sibling") {
    if (!personId) return;
    close();
    router.push(`/person/new?connect=${personId}&kind=${kind}`);
  }

  return (
    <Modal open={open} onClose={close} ariaLabel="Person details">
      {person && (
        <>
          <header className="flex items-start gap-4 p-5 border-b border-rule">
            <PhotoOrInitials person={person} />
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-[24px] leading-tight tracking-tight">
                {person.displayName}
                {person.maidenName && (
                  <span className="text-foreground-soft italic font-light text-[18px] ml-2">
                    née {person.maidenName}
                  </span>
                )}
              </h2>
              <div className="flex items-baseline gap-3 mt-1 text-foreground-soft text-[13px] tabular flex-wrap">
                {person.dob && (
                  <span>
                    b. {person.dob}
                    {person.birthplace ? `, ${person.birthplace}` : ""}
                  </span>
                )}
                {person.dod && <span>d. {person.dod}</span>}
                {person.isLiving === false && !person.dod && <span>deceased</span>}
                {person.isPlaceholder && (
                  <span className="px-1.5 py-0.5 border border-rule rounded-sm text-[10px] uppercase tracking-wider text-foreground-faint">
                    placeholder
                  </span>
                )}
              </div>
              {person.occupation && (
                <div className="mt-1 text-foreground-soft text-[13px]">
                  {person.occupation}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/person/${person.id}`}
                onClick={close}
                className="text-[12px] text-foreground-faint hover:text-foreground underline-offset-2 hover:underline"
              >
                Full page ↗
              </Link>
              <button
                type="button"
                aria-label="Close"
                onClick={close}
                className="text-foreground-faint hover:text-foreground text-[22px] leading-none w-7 h-7 grid place-items-center"
              >
                ×
              </button>
            </div>
          </header>

          <div className="overflow-y-auto p-5 flex flex-col gap-6">
            {editing ? (
              <>
                <PersonEditForm
                  person={toEditable(person)}
                  onSaved={() => setEditing(false)}
                  onCancel={() => setEditing(false)}
                />
                <LinkExistingForm
                  personId={person.id}
                  others={graph.persons
                    .filter((p) => p.id !== person.id)
                    .map((p) => ({
                      id: p.id,
                      displayName: p.displayName ?? p.id,
                    }))
                    .sort((a, b) => a.displayName.localeCompare(b.displayName))}
                />
              </>
            ) : (
              <ViewSections person={person} graph={graph} />
            )}
          </div>

          {!editing && (
            <footer className="border-t border-rule p-4 flex flex-wrap items-center gap-2 bg-surface">
              <Button size="sm" onClick={() => setEditing(true)}>
                Edit
              </Button>
              <DeletePersonControl
                personId={person.id}
                personName={person.displayName}
                onDeleted={close}
              />
              <div className="ml-auto flex flex-wrap items-center gap-1">
                <span className="small-caps mr-1">Add</span>
                <Button variant="ghost" size="sm" onClick={() => goToAddRelative("parent")}>
                  +Parent
                </Button>
                <Button variant="ghost" size="sm" onClick={() => goToAddRelative("child")}>
                  +Child
                </Button>
                <Button variant="ghost" size="sm" onClick={() => goToAddRelative("spouse")}>
                  +Spouse
                </Button>
                <Button variant="ghost" size="sm" onClick={() => goToAddRelative("sibling")}>
                  +Sibling
                </Button>
              </div>
            </footer>
          )}
        </>
      )}
    </Modal>
  );
}

function PhotoOrInitials({ person }: { person: Person }) {
  const initials =
    (person.firstName?.[0] ?? "") + (person.lastName?.[0] ?? "");
  return (
    <div
      className="h-16 w-16 rounded-[6px] border border-rule overflow-hidden grid place-items-center font-display text-[18px] text-foreground-faint shrink-0"
      style={{ background: "var(--photo-tint)" }}
    >
      {person.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.photoUrl} alt="" className="w-full h-full object-cover" />
      ) : (
        initials.toUpperCase() || "?"
      )}
    </div>
  );
}

function ViewSections({ person, graph }: { person: Person; graph: FamilyGraph }) {
  const idx = indexGraph(graph);
  const parents = idx.parentsOf.get(person.id) ?? [];
  const children = idx.childrenOf.get(person.id) ?? [];
  const partners = idx.partnersOf.get(person.id) ?? [];
  const siblingSet = new Set<string>();
  for (const { id: parentId } of parents) {
    for (const k of idx.childrenOf.get(parentId) ?? []) {
      if (k.id !== person.id) siblingSet.add(k.id);
    }
  }
  const siblings = [...siblingSet]
    .map((id) => graph.persons.find((p) => p.id === id))
    .filter(Boolean) as typeof graph.persons;

  const sections: Array<[string, Array<{ id: string; displayName?: string; tag?: string }>]> = [
    [
      "Parents",
      parents.map(({ id, kind }) => ({
        id,
        displayName: graph.persons.find((p) => p.id === id)?.displayName,
        tag: kind === "adoptive" ? "adoptive" : undefined,
      })),
    ],
    [
      "Siblings",
      siblings.map((s) => ({ id: s.id, displayName: s.displayName })),
    ],
    [
      "Partners",
      partners.map(({ id, status }) => ({
        id,
        displayName: graph.persons.find((p) => p.id === id)?.displayName,
        tag:
          status === "current"
            ? "married"
            : status === "former"
              ? "former"
              : status === "widowed"
                ? "widowed"
                : undefined,
      })),
    ],
    [
      "Children",
      children.map(({ id, kind }) => ({
        id,
        displayName: graph.persons.find((p) => p.id === id)?.displayName,
        tag: kind === "adoptive" ? "adoptive" : undefined,
      })),
    ],
  ];

  return (
    <>
      {sections.map(([label, items]) =>
        items.length > 0 ? (
          <section key={label}>
            <SectionLabel count={items.length}>{label}</SectionLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
              {items.map((it) => (
                <Link
                  key={it.id}
                  href={`/person/${it.id}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-[4px] border border-rule-soft hover:border-foreground-faint hover:bg-surface"
                >
                  <span className="text-[14px] truncate">{it.displayName ?? it.id}</span>
                  {it.tag && (
                    <span className="text-[10px] uppercase tracking-wider text-foreground-faint">
                      {it.tag}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </section>
        ) : null,
      )}

      {person.bio && (
        <section>
          <SectionLabel>Notes</SectionLabel>
          <p className="font-display text-[15px] leading-relaxed whitespace-pre-wrap mt-2">
            {person.bio}
          </p>
        </section>
      )}
    </>
  );
}

function toEditable(p: Person): EditablePerson {
  return {
    id: p.id,
    firstName: p.firstName,
    lastName: p.lastName,
    maidenName: p.maidenName,
    nickname: p.nickname,
    gender: p.gender,
    dob: p.dob,
    dod: p.dod,
    isLiving: p.isLiving,
    isPlaceholder: p.isPlaceholder,
    photoUrl: p.photoUrl,
    birthplace: p.birthplace,
    occupation: p.occupation,
    bio: p.bio,
    updatedAt: p.updatedAt.toISOString(),
  };
}
