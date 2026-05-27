"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { indexGraph, relationship, type FamilyGraph } from "@/lib/kinship";
import { cn } from "@/lib/utils";
import {
  matchesFilter,
  type PersonFilter,
  type StatusFilter,
} from "@/lib/filters/personFilter";
import type { Person } from "@/lib/db/schema";

export interface DirRow {
  id: string;
  displayName: string;
  firstName: string;
  lastName: string;
  nickname: string | null;
  maidenName: string | null;
  dob: string | null;
  dod: string | null;
  isLiving: boolean;
  isPlaceholder: boolean;
  photoUrl: string | null;
  birthplace: string | null;
  occupation: string | null;
  bio: string | null;
  updatedAt: string;
}

function toPerson(r: DirRow): Person {
  return {
    id: r.id,
    displayName: r.displayName,
    firstName: r.firstName,
    lastName: r.lastName,
    maidenName: r.maidenName,
    nickname: r.nickname,
    gender: "unknown",
    dob: r.dob,
    dod: r.dod,
    isLiving: r.isLiving,
    isPlaceholder: r.isPlaceholder,
    photoUrl: r.photoUrl,
    birthplace: r.birthplace,
    occupation: r.occupation,
    bio: r.bio,
    createdBy: null,
    createdAt: new Date(r.updatedAt),
    updatedAt: new Date(r.updatedAt),
  } as Person;
}

export function PeopleDirectory({
  rows,
  graph,
  meId,
}: {
  rows: DirRow[];
  graph: FamilyGraph;
  meId: string | null;
}) {
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [place, setPlace] = useState("");
  const [occ, setOcc] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const idx = useMemo(() => indexGraph(graph), [graph]);

  const filter: PersonFilter = useMemo(
    () => ({
      q: q.trim() || undefined,
      yearFrom: from ? Number(from) : undefined,
      yearTo: to ? Number(to) : undefined,
      place: place.trim() || undefined,
      occ: occ.trim() || undefined,
      status,
    }),
    [q, from, to, place, occ, status],
  );

  const filtered = useMemo(
    () => rows.filter((r) => matchesFilter(toPerson(r), filter)),
    [rows, filter],
  );

  const inputCls =
    "h-9 px-3 rounded-[5px] border border-rule bg-surface-elevated text-[13px] text-foreground placeholder:text-foreground-faint focus:outline-none focus:border-foreground";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <input
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
          placeholder="Search name, bio, occupation…"
          className={`${inputCls} flex-1 min-w-[200px]`}
        />
        <input
          type="number"
          value={from}
          onChange={(e) => setFrom(e.currentTarget.value)}
          placeholder="Born from"
          className={`${inputCls} w-28`}
        />
        <input
          type="number"
          value={to}
          onChange={(e) => setTo(e.currentTarget.value)}
          placeholder="to"
          className={`${inputCls} w-24`}
        />
        <input
          type="text"
          value={place}
          onChange={(e) => setPlace(e.currentTarget.value)}
          placeholder="Birthplace"
          className={`${inputCls} w-40`}
        />
        <input
          type="text"
          value={occ}
          onChange={(e) => setOcc(e.currentTarget.value)}
          placeholder="Occupation"
          className={`${inputCls} w-36`}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3 mb-6 pb-4 border-b border-rule">
        <div className="flex gap-1 flex-wrap">
          {(
            [
              ["all", "All"],
              ["living", "Living"],
              ["deceased", "Deceased"],
              ["placeholders", "Placeholders"],
              ["no-photo", "No photo"],
            ] as Array<[StatusFilter, string]>
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setStatus(k)}
              className={cn(
                "h-8 px-3 text-[12px] rounded-sm border transition-colors duration-150",
                status === k
                  ? "border-accent text-accent"
                  : "border-rule text-foreground-soft hover:text-foreground hover:border-foreground-faint",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="ml-auto text-[12px] text-foreground-faint">
          {filtered.length} of {rows.length}
        </div>
      </div>

      <table className="w-full text-[14px]">
        <thead>
          <tr className="text-left small-caps text-foreground-faint">
            <th className="py-2 font-normal">Name</th>
            <th className="py-2 font-normal text-right tabular">Lifespan</th>
            <th className="py-2 font-normal">Relation</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((r) => {
            const rel = meId && meId !== r.id
              ? relationship(idx, meId, r.id).label
              : meId === r.id
                ? "you"
                : null;
            const span = r.dob
              ? `${r.dob.slice(0, 4)}${r.dod ? `–${r.dod.slice(0, 4)}` : r.isLiving ? "–" : "–?"}`
              : r.dod
                ? `?–${r.dod.slice(0, 4)}`
                : "—";
            return (
              <tr
                key={r.id}
                className="border-t border-rule-soft hover:bg-surface transition-colors duration-100"
              >
                <td className="py-2.5 pr-4">
                  <Link
                    href={`/person/${r.id}`}
                    className="flex items-center gap-3 group"
                  >
                    <div
                      className="h-8 w-8 rounded-[4px] border border-rule overflow-hidden grid place-items-center text-[10px] text-foreground-faint font-display"
                      style={{ background: "var(--photo-tint)" }}
                    >
                      {r.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={r.photoUrl}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        initials(r.displayName)
                      )}
                    </div>
                    <span className="group-hover:text-accent transition-colors duration-100">
                      {r.displayName}
                    </span>
                    {r.isPlaceholder && (
                      <span className="text-[10px] uppercase tracking-wider text-foreground-faint border border-rule rounded-sm px-1.5 py-0.5">
                        placeholder
                      </span>
                    )}
                  </Link>
                </td>
                <td className="py-2.5 text-right tabular text-foreground-soft pr-4">
                  {span}
                </td>
                <td className="py-2.5 text-foreground-soft">{rel}</td>
              </tr>
            );
          })}
          {filtered.length === 0 && (
            <tr>
              <td colSpan={3} className="py-10 text-center text-foreground-faint">
                No matches.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
