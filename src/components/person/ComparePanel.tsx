"use client";

import { useMemo, useState } from "react";
import { indexGraph, relationship, type FamilyGraph } from "@/lib/kinship";
import { Button } from "@/components/design/Button";
import { SectionLabel } from "@/components/design/Label";
import { Card } from "@/components/design/Card";
import {
  PersonCombobox,
  type ComboboxPerson,
} from "@/components/person/PersonCombobox";
import Link from "next/link";

type PersonRef = ComboboxPerson;

export function ComparePanel({
  graph,
  people,
  initialA,
  initialB,
}: {
  graph: FamilyGraph;
  people: PersonRef[];
  initialA?: string;
  initialB?: string;
}) {
  const idx = useMemo(() => indexGraph(graph), [graph]);
  const [aId, setAId] = useState(initialA ?? "");
  const [bId, setBId] = useState(initialB ?? "");
  const [result, setResult] = useState<ReturnType<typeof relationship> | null>(null);
  const [computedFor, setComputedFor] = useState<{ a: string; b: string } | null>(null);

  function compute() {
    if (!aId || !bId) return;
    setResult(relationship(idx, aId, bId));
    setComputedFor({ a: aId, b: bId });
  }

  const meta = (id: string) => people.find((p) => p.id === id);
  const aPerson = computedFor && meta(computedFor.a);
  const bPerson = computedFor && meta(computedFor.b);

  return (
    <div className="flex flex-col gap-10 max-w-3xl">
      <div className="grid grid-cols-1 md:grid-cols-[1fr,auto,1fr,auto] gap-4 md:items-end">
        <PersonPicker
          label="Person A"
          value={aId}
          onChange={setAId}
          people={people}
          excludeIds={bId ? [bId] : []}
        />
        <span className="hidden md:block font-display italic text-foreground-faint pb-2.5">
          and
        </span>
        <PersonPicker
          label="Person B"
          value={bId}
          onChange={setBId}
          people={people}
          excludeIds={aId ? [aId] : []}
        />
        <Button onClick={compute} disabled={!aId || !bId || aId === bId}>
          Compute
        </Button>
      </div>

      {result && computedFor && aPerson && bPerson && (
        <Card className="p-8">
          <SectionLabel>Relationship</SectionLabel>
          <h2 className="font-display text-[28px] mt-2 leading-tight">
            {result.kind === "self" ? (
              <>
                <Link href={`/person/${computedFor.a}`} className="hover:text-accent">
                  {aPerson.displayName}
                </Link>{" "}
                <span className="italic font-light">is the same person.</span>
              </>
            ) : result.kind === "unrelated" ? (
              <>
                <Link href={`/person/${computedFor.a}`} className="hover:text-accent">
                  {aPerson.displayName}
                </Link>{" "}
                <span className="italic font-light">and</span>{" "}
                <Link href={`/person/${computedFor.b}`} className="hover:text-accent">
                  {bPerson.displayName}
                </Link>{" "}
                <span className="italic font-light">are not related.</span>
              </>
            ) : (
              <>
                <Link href={`/person/${computedFor.b}`} className="hover:text-accent">
                  {bPerson.displayName}
                </Link>{" "}
                <span className="italic font-light">is</span>{" "}
                <Link href={`/person/${computedFor.a}`} className="hover:text-accent">
                  {aPerson.displayName}
                </Link>
                <span className="italic font-light">&rsquo;s</span>{" "}
                <span className="text-accent">{result.label}</span>
                <span className="italic font-light">.</span>
              </>
            )}
          </h2>
          {result.path.nodes.length > 1 && (
            <div className="mt-6 flex flex-wrap items-center gap-1.5 text-[13px]">
              {result.path.nodes.map((id, i) => {
                const p = meta(id);
                const edge = result.path.edges[i - 1];
                return (
                  <span key={`${id}-${i}`} className="flex items-center gap-1.5">
                    {i > 0 && edge && (
                      <span className="text-foreground-faint italic font-display">
                        {edge.type === "parent"
                          ? "↑ parent"
                          : edge.type === "child"
                            ? "↓ child"
                            : "⇔ partner"}
                      </span>
                    )}
                    <Link
                      href={`/person/${id}`}
                      className="px-2 py-1 rounded-sm border border-rule hover:border-foreground-faint hover:text-accent"
                    >
                      {p?.displayName ?? id}
                    </Link>
                  </span>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function PersonPicker({
  label,
  value,
  onChange,
  people,
  excludeIds,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  people: PersonRef[];
  excludeIds?: string[];
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="small-caps">{label}</label>
      <PersonCombobox
        people={people}
        value={value || null}
        onChange={(v) => onChange(v ?? "")}
        placeholder="— pick —"
        excludeIds={excludeIds}
      />
    </div>
  );
}
