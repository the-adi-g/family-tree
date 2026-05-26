"use client";

import { Command } from "cmdk";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { relationship, indexGraph } from "@/lib/kinship";
import type { FamilyGraph, KinPerson } from "@/lib/kinship";

interface SearchablePerson extends KinPerson {
  dob?: string | null;
  dod?: string | null;
  photoUrl?: string | null;
  nickname?: string | null;
  maidenName?: string | null;
}

export function CommandK({
  graph,
  meId,
  people,
}: {
  graph: FamilyGraph;
  meId: string | null;
  people: SearchablePerson[];
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const idx = indexGraph(graph);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      } else if (e.key === "/" && !open && !isTypingTarget(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);

    // Also wire up the topbar search button
    const handler = () => setOpen(true);
    document.addEventListener("ft:open-search", handler);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("ft:open-search", handler);
    };
  }, [open]);

  function go(id: string) {
    setOpen(false);
    router.push(`/person/${id}`);
  }

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-50 grid place-items-start pt-[12vh] px-4 bg-foreground/30 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <Command
            label="Search people"
            shouldFilter={true}
            className="w-full max-w-xl rounded-[8px] border border-rule bg-surface-elevated shadow-xl overflow-hidden"
            style={{
              animation: "page-fade-in 150ms ease-out both",
            }}
          >
            <Command.Input
              placeholder="Search by name, nickname, maiden name…"
              autoFocus
              className="w-full h-14 px-5 bg-transparent text-foreground placeholder:text-foreground-faint border-b border-rule focus:outline-none text-[16px] font-sans"
            />
            <Command.List className="max-h-[60vh] overflow-y-auto py-2">
              <Command.Empty className="px-5 py-8 text-foreground-faint text-[14px] text-center">
                No matches.
              </Command.Empty>
              {people.map((p) => {
                const label = meId && meId !== p.id
                  ? relationship(idx, meId, p.id).label
                  : meId === p.id
                    ? "you"
                    : null;
                const keywords = [
                  p.firstName,
                  p.lastName,
                  p.nickname,
                  p.maidenName,
                  p.displayName,
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <Command.Item
                    key={p.id}
                    value={`${p.displayName} ${keywords}`}
                    onSelect={() => go(p.id)}
                    className="px-5 py-2.5 flex items-center gap-3 text-[14px] cursor-pointer aria-selected:bg-surface aria-selected:text-foreground"
                  >
                    <div
                      className="h-8 w-8 rounded-[4px] overflow-hidden border border-rule grid place-items-center text-[11px] text-foreground-faint font-display"
                      style={{ background: "var(--photo-tint)" }}
                    >
                      {p.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.photoUrl}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        initials(p.displayName ?? "")
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="truncate text-foreground">
                        {p.displayName}
                      </div>
                      {label && (
                        <div className="text-[11px] text-accent tabular">
                          {label}
                        </div>
                      )}
                    </div>
                    {p.dob && (
                      <div className="text-[11px] text-foreground-faint tabular">
                        {p.dob.slice(0, 4)}
                        {p.dod ? `–${p.dod.slice(0, 4)}` : ""}
                      </div>
                    )}
                  </Command.Item>
                );
              })}
            </Command.List>
          </Command>
        </div>
      )}
    </>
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

function isTypingTarget(t: EventTarget | null) {
  if (!t || !(t instanceof HTMLElement)) return false;
  const tag = t.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    t.isContentEditable
  );
}
