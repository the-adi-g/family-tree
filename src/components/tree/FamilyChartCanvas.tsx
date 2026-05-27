"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { indexGraph, relationship, type FamilyGraph } from "@/lib/kinship";
import type { Person } from "@/lib/db/schema";
import {
  toFamilyChartData,
  type FamilyChartDatum,
} from "@/lib/tree/familyChartAdapter";
import {
  matchesFilter,
  isFilterActive,
  type PersonFilter,
} from "@/lib/filters/personFilter";
import { PersonModal } from "@/components/person/PersonModal";

import "family-chart/styles/family-chart.css";

interface Props {
  graph: FamilyGraph;
  personById: Record<string, Person>;
  initialFocusId: string;
  filter: PersonFilter;
}

interface CompareState {
  aId: string;
  bId: string;
  label: string;
  pathLabels: string[];
}

export function FamilyChartCanvas({
  graph,
  personById,
  initialFocusId,
  filter,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const chartRef = useRef<any>(null);
  const router = useRouter();

  const [compareA, setCompareA] = useState<string | null>(null);
  const [compare, setCompare] = useState<CompareState | null>(null);
  const [modalPersonId, setModalPersonId] = useState<string | null>(null);

  const data: FamilyChartDatum[] = useMemo(
    () => toFamilyChartData(graph, personById),
    [graph, personById],
  );

  const visibleIds = useMemo(() => {
    if (!isFilterActive(filter)) return null;
    const set = new Set<string>();
    for (const p of graph.persons) {
      const row = personById[p.id];
      if (row && matchesFilter(row, filter)) set.add(p.id);
    }
    return set;
  }, [graph, personById, filter]);

  const idx = useMemo(() => indexGraph(graph), [graph]);

  // Stash latest refs so the chart callback (registered once) always reads fresh state.
  const compareARef = useRef(compareA);
  const visibleIdsRef = useRef(visibleIds);
  useEffect(() => {
    compareARef.current = compareA;
  }, [compareA]);
  useEffect(() => {
    visibleIdsRef.current = visibleIds;
  }, [visibleIds]);

  // Mount chart once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;

    (async () => {
      const f3 = await import("family-chart");
      if (cancelled) return;
      container.innerHTML = "";
      container.classList.add("f3");

      const chart = f3
        .createChart(container, data as never)
        .setTransitionTime(300)
        .setCardXSpacing(260)
        .setCardYSpacing(170)
        .setOrientationVertical();

      const card = chart
        .setCardHtml()
        .setCardDisplay([["label"], []])
        .setCardDim({ w: 220, h: 80 });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      card.setCardInnerHtmlCreator((d: any) => {
        // TreeDatum wraps Datum: d.data === Datum, so id is at d.data.id
        // and our custom payload (label, photoUrl, dob, …) is at d.data.data.*
        const id: string = d?.data?.id ?? "";
        const data = (d?.data?.data ?? {}) as Partial<FamilyChartDatum["data"]>;
        const label = data.label ?? "Unknown";
        const dim = !!visibleIdsRef.current && !!id && !visibleIdsRef.current.has(id);
        const sel = !!id && compareARef.current === id;
        const photo = data.photoUrl
          ? `<div class="ft-card-photo"><img src="${escapeAttr(data.photoUrl)}" alt=""/></div>`
          : `<div class="ft-card-photo ft-card-photo-empty">${escapeHtml(initials(label))}</div>`;
        const dates = formatDates(data.dob ?? null, data.dod ?? null);
        const placeholder = data.isPlaceholder
          ? `<span class="ft-card-pill">placeholder</span>`
          : "";
        return `
          <div class="ft-card ${dim ? "ft-card-dim" : ""} ${sel ? "ft-card-selected" : ""} ${data.isPlaceholder ? "ft-card-placeholder" : ""}">
            ${photo}
            <div class="ft-card-meta">
              <div class="ft-card-name">${escapeHtml(label)}</div>
              <div class="ft-card-sub">${dates}${placeholder}</div>
            </div>
            <button type="button" class="ft-card-expand" data-expand aria-label="Open details">↗</button>
          </div>
        `;
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      card.setOnCardClick((e: MouseEvent, d: any) => {
        const id: string = d?.data?.id ?? "";
        if (!id) return;
        // Expand-icon click → modal; bypass focus/compare entirely.
        const target = e.target as HTMLElement | null;
        if (target?.closest?.("[data-expand]")) {
          e.stopPropagation?.();
          setModalPersonId(id);
          return;
        }
        const aPrev = compareARef.current;
        if (e.shiftKey && aPrev && aPrev !== id) {
          const rel = relationship(idx, aPrev, id);
          const nameA = personById[aPrev]?.displayName ?? aPrev;
          const nameB = personById[id]?.displayName ?? id;
          const pathLabels = rel.path.nodes.map(
            (nid) => personById[nid]?.displayName ?? nid,
          );
          let label: string;
          if (rel.kind === "self") label = `${nameA} is the same person.`;
          else if (rel.kind === "unrelated")
            label = `${nameA} and ${nameB} are not related.`;
          else label = `${nameB} is ${nameA}'s ${rel.label}.`;
          setCompare({ aId: aPrev, bId: id, label, pathLabels });
          return;
        }
        setCompareA(id);
        setCompare(null);
        chart.updateMainId(id);
        chart.updateTree({ tree_position: "main_to_middle" });
      });

      chart.updateMainId(initialFocusId);
      chart.updateTree({ initial: true, tree_position: "main_to_middle" });
      chartRef.current = chart;
    })();

    return () => {
      cancelled = true;
      container.innerHTML = "";
      chartRef.current = null;
    };
    // mount once; later re-renders feed through other effects
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push data changes (filter dimming, graph changes)
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.updateData(data as never);
    chart.updateTree({ tree_position: "inherit" });
  }, [data, visibleIds]);

  // ESC clears compare
  useEffect(() => {
    if (!compare) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCompare(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compare]);

  return (
    <div className="relative">
      <div className="text-[12px] text-foreground-faint mb-2">
        Tip: click a card to focus, <kbd className="px-1 border border-rule rounded-[3px]">Shift</kbd>+click another to compare relationships.
        {compareA && !compare && (
          <span className="ml-2">
            Comparing from <strong>{personById[compareA]?.displayName ?? compareA}</strong> — shift-click someone else.
            <button
              onClick={() => setCompareA(null)}
              className="ml-2 underline text-accent"
              type="button"
            >
              clear
            </button>
          </span>
        )}
      </div>
      {compare && (
        <div className="mb-3 rounded-[6px] border border-accent/40 bg-surface-elevated px-4 py-3 flex items-start gap-3">
          <div className="flex-1">
            <div className="font-display text-[16px] text-foreground">
              {compare.label}
            </div>
            <div className="text-[12px] text-foreground-faint mt-1">
              {compare.pathLabels.join(" → ")}
            </div>
            <button
              type="button"
              className="mt-2 text-[12px] underline text-accent"
              onClick={() => router.push(`/compare?a=${compare.aId}&b=${compare.bId}`)}
            >
              See full breakdown
            </button>
          </div>
          <button
            type="button"
            aria-label="Dismiss"
            className="text-foreground-faint hover:text-foreground text-[18px] leading-none"
            onClick={() => setCompare(null)}
          >
            ×
          </button>
        </div>
      )}
      <div
        ref={containerRef}
        className="w-full rounded-[8px] border border-rule bg-surface ft-tree-host"
        style={{ height: "calc(100vh - 240px)", minHeight: 480 }}
      />
      <PersonModal
        personId={modalPersonId}
        personById={personById}
        graph={graph}
        onClose={() => setModalPersonId(null)}
      />
    </div>
  );
}

function initials(name: string | null | undefined): string {
  if (!name) return "?";
  return (
    name
      .split(/\s+/)
      .map((s) => s[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

function formatDates(dob: string | null, dod: string | null): string {
  if (!dob && !dod) return "";
  const a = dob ? dob.slice(0, 4) : "?";
  if (!dod) return a;
  return `${a}–${dod.slice(0, 4)}`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s: string): string {
  return escapeHtml(s);
}
