import { PersonCard } from "./PersonCard";
import { SectionLabel } from "@/components/design/Label";
import {
  relationship as computeRel,
  indexGraph,
  type FamilyGraph,
} from "@/lib/kinship";
import Link from "next/link";
import { Button } from "@/components/design/Button";
import { LinkExistingForm } from "./LinkExistingForm";
import { PersonDetailEditor } from "./PersonDetailEditor";

interface FullPerson {
  id: string;
  displayName: string;
  firstName: string;
  lastName: string | null;
  maidenName?: string | null;
  nickname?: string | null;
  gender: "male" | "female" | "other" | "unknown";
  dob: string | null;
  dod: string | null;
  isLiving: boolean;
  isPlaceholder: boolean;
  photoUrl: string | null;
  birthplace: string | null;
  occupation: string | null;
  bio: string | null;
  updatedAt: Date;
}

export interface PersonDetailProps {
  person: FullPerson;
  graph: FamilyGraph;
  /** The logged-in user's personId, if linked — used for "relationship to me" */
  meId: string | null;
  /** True if the viewer is allowed to edit/add/delete (any signed-in user). */
  canEdit: boolean;
}

export function PersonDetail({ person, graph, meId, canEdit }: PersonDetailProps) {
  const idx = indexGraph(graph);
  const parents = idx.parentsOf.get(person.id) ?? [];
  const children = idx.childrenOf.get(person.id) ?? [];
  const partners = idx.partnersOf.get(person.id) ?? [];

  // Siblings: any person who shares ≥1 parent with this person
  const siblingSet = new Set<string>();
  for (const { id: parentId } of parents) {
    const kids = idx.childrenOf.get(parentId) ?? [];
    for (const k of kids) if (k.id !== person.id) siblingSet.add(k.id);
  }
  const siblings = [...siblingSet]
    .map((id) => graph.persons.find((p) => p.id === id))
    .filter(Boolean) as typeof graph.persons;

  const meLabel =
    meId && meId !== person.id
      ? computeRel(idx, meId, person.id).label
      : meId === person.id
        ? "you"
        : null;

  const meta = (id: string) => {
    const p = graph.persons.find((x) => x.id === id);
    return p ?? null;
  };

  return (
    <article className="flex flex-col gap-12">
      {/* Header */}
      <header className="flex items-start gap-6">
        <div
          className="h-28 w-28 rounded-[8px] border border-rule overflow-hidden grid place-items-center font-display text-[26px] text-foreground-faint"
          style={{ background: "var(--photo-tint)" }}
          aria-hidden
        >
          {person.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={person.photoUrl}
              alt=""
              className="w-full h-full object-cover"
            />
          ) : (
            person.firstName[0] +
            (person.lastName?.[0] ?? "")
          )}
        </div>
        <div className="flex-1 min-w-0">
          {meLabel && (
            <span className="small-caps text-accent">{meLabel}</span>
          )}
          <h1 className="font-display text-[40px] leading-[1.05] tracking-tight mt-1">
            {person.displayName}
            {person.maidenName && (
              <span className="text-foreground-soft italic font-light text-[28px] ml-2">
                née {person.maidenName}
              </span>
            )}
          </h1>
          <div className="flex items-baseline gap-3 mt-2 text-foreground-soft text-[14px] tabular">
            {person.dob && (
              <span>
                b. {person.dob}
                {person.birthplace ? `, ${person.birthplace}` : ""}
              </span>
            )}
            {person.dod && <span>d. {person.dod}</span>}
            {person.isLiving === false && !person.dod && (
              <span>deceased</span>
            )}
            {person.isPlaceholder && (
              <span className="px-1.5 py-0.5 border border-rule rounded-sm text-[11px] uppercase tracking-wider text-foreground-faint">
                placeholder
              </span>
            )}
          </div>
          {person.occupation && (
            <div className="mt-1 text-foreground-soft text-[14px]">
              {person.occupation}
            </div>
          )}
        </div>
      </header>

      {/* Parents */}
      {parents.length > 0 && (
        <section>
          <SectionLabel count={parents.length}>Parents</SectionLabel>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {parents.map(({ id, kind }) => {
              const p = meta(id);
              if (!p) return null;
              const meRel =
                meId && meId !== id ? computeRel(idx, meId, id).label : null;
              return (
                <PersonCard
                  key={id}
                  id={id}
                  displayName={p.displayName ?? id}
                  isPlaceholder={p.isPlaceholder}
                  relationship={
                    meRel ?? (kind === "adoptive" ? "adoptive" : null)
                  }
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Siblings */}
      {siblings.length > 0 && (
        <section>
          <SectionLabel count={siblings.length}>Siblings</SectionLabel>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {siblings.map((s) => {
              const meRel =
                meId && meId !== s.id ? computeRel(idx, meId, s.id).label : null;
              return (
                <PersonCard
                  key={s.id}
                  id={s.id}
                  displayName={s.displayName ?? s.id}
                  isPlaceholder={s.isPlaceholder}
                  relationship={meRel}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Partners */}
      {partners.length > 0 && (
        <section>
          <SectionLabel count={partners.length}>Partners</SectionLabel>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {partners.map(({ id, status }) => {
              const p = meta(id);
              if (!p) return null;
              return (
                <PersonCard
                  key={id}
                  id={id}
                  displayName={p.displayName ?? id}
                  isPlaceholder={p.isPlaceholder}
                  relationship={
                    status === "current"
                      ? "married"
                      : status === "former"
                        ? "former"
                        : status === "widowed"
                          ? "widowed"
                          : null
                  }
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Children */}
      {children.length > 0 && (
        <section>
          <SectionLabel count={children.length}>Children</SectionLabel>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {children.map(({ id, kind }) => {
              const p = meta(id);
              if (!p) return null;
              const meRel =
                meId && meId !== id ? computeRel(idx, meId, id).label : null;
              return (
                <PersonCard
                  key={id}
                  id={id}
                  displayName={p.displayName ?? id}
                  isPlaceholder={p.isPlaceholder}
                  relationship={
                    meRel ?? (kind === "adoptive" ? "adoptive" : null)
                  }
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Bio */}
      {person.bio && (
        <section>
          <SectionLabel>Notes</SectionLabel>
          <p className="font-display text-[18px] leading-relaxed max-w-2xl whitespace-pre-wrap">
            {person.bio}
          </p>
        </section>
      )}

      {/* Edit / Delete / Add */}
      {canEdit && (
        <>
          <PersonDetailEditor person={person} />
          <section className="border-t border-rule pt-6 flex flex-wrap gap-2 text-[13px]">
            <span className="small-caps mr-2 self-center">Add new</span>
            <Link href={`/person/new?connect=${person.id}&kind=parent`}>
              <Button variant="ghost" size="sm">+ Parent</Button>
            </Link>
            <Link href={`/person/new?connect=${person.id}&kind=child`}>
              <Button variant="ghost" size="sm">+ Child</Button>
            </Link>
            <Link href={`/person/new?connect=${person.id}&kind=spouse`}>
              <Button variant="ghost" size="sm">+ Spouse</Button>
            </Link>
            <Link href={`/person/new?connect=${person.id}&kind=sibling`}>
              <Button variant="ghost" size="sm">+ Sibling</Button>
            </Link>
          </section>
          <LinkExistingForm
            personId={person.id}
            others={graph.persons
              .filter((p) => p.id !== person.id)
              .map((p) => ({ id: p.id, displayName: p.displayName ?? p.id }))
              .sort((a, b) => a.displayName.localeCompare(b.displayName))}
          />
        </>
      )}
    </article>
  );
}
