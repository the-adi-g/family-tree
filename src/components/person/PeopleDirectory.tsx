"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { indexGraph, relationship, type FamilyGraph } from "@/lib/kinship";
import { cn } from "@/lib/utils";

interface DirRow {
  id: string;
  displayName: string;
  dob: string | null;
  dod: string | null;
  isLiving: boolean;
  isPlaceholder: boolean;
  photoUrl: string | null;
  updatedAt: string;
}

type Filter = "all" | "living" | "deceased" | "placeholders" | "no-photo";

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
  const [filter, setFilter] = useState<Filter>("all");
  const idx = useMemo(() => indexGraph(graph), [graph]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "living" && !r.isLiving) return false;
      if (filter === "deceased" && r.isLiving) return false;
      if (filter === "placeholders" && !r.isPlaceholder) return false;
      if (filter === "no-photo" && r.photoUrl) return false;
      if (needle && !r.displayName.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [rows, q, filter]);

  return (
    <div>
      {/* Filter row */}
      <div className="flex flex-wrap items-center gap-3 mb-6 pb-4 border-b border-rule">
        <input
          value={q}
          onChange={(e) => setQ(e.currentTarget.value)}
          placeholder="Filter…"
          className="h-9 px-3 bg-transparent border-b border-rule focus:border-accent focus:outline-none text-[14px] flex-1 min-w-[200px]"
        />
        <div className="flex gap-1 flex-wrap">
          {(
            [
              ["all", "All"],
              ["living", "Living"],
              ["deceased", "Deceased"],
              ["placeholders", "Placeholders"],
              ["no-photo", "No photo"],
            ] as Array<[Filter, string]>
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={cn(
                "h-8 px-3 text-[12px] rounded-sm border transition-colors duration-150",
                filter === k
                  ? "border-accent text-accent"
                  : "border-rule text-foreground-soft hover:text-foreground hover:border-foreground-faint",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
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
