"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  useReactFlow,
  type Node,
  type Edge,
  type NodeProps,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { indexGraph, relationship, type FamilyGraph } from "@/lib/kinship";
import type { Person } from "@/lib/db/schema";
import { layoutFamilyGraph } from "@/lib/tree/treeLayout";
import { initials } from "@/lib/format";
import {
  matchesFilter,
  isFilterActive,
  type PersonFilter,
} from "@/lib/filters/personFilter";
import { PersonModal } from "@/components/person/PersonModal";

interface Props {
  graph: FamilyGraph;
  personById: Record<string, Person>;
  initialFocusId: string;
  filter: PersonFilter;
  personCount: number;
}

interface CompareState {
  aId: string;
  bId: string;
  label: string;
  pathLabels: string[];
}

interface PersonNodeData {
  label: string;
  photoUrl: string | null;
  dob: string | null;
  dod: string | null;
  isPlaceholder: boolean;
  dim: boolean;
  selected: boolean;
  [key: string]: unknown;
}

const hiddenHandle = { opacity: 0, pointerEvents: "none" as const };

const PersonCardNode = memo(function PersonCardNode({
  data,
}: NodeProps & { data: PersonNodeData }) {
  return (
    <>
      <Handle type="target" position={Position.Top} style={hiddenHandle} />
      <div
        className={[
          "ft-card",
          data.dim ? "ft-card-dim" : "",
          data.selected ? "ft-card-selected" : "",
          data.isPlaceholder ? "ft-card-placeholder" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="ft-card-photo">
          {data.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.photoUrl} alt="" />
          ) : (
            initials(data.label)
          )}
        </div>
        <div className="ft-card-meta">
          <div className="ft-card-name">{data.label}</div>
          <div className="ft-card-sub">
            {formatDates(data.dob, data.dod)}
            {data.isPlaceholder && (
              <span className="ft-card-pill">placeholder</span>
            )}
          </div>
        </div>
        <button
          type="button"
          className="ft-card-expand nodrag"
          data-expand
          aria-label="Open details"
        >
          ↗
        </button>
      </div>
      <Handle type="source" position={Position.Bottom} style={hiddenHandle} />
    </>
  );
});

const UnionNode = memo(function UnionNode() {
  return (
    <div style={{ width: 1, height: 1 }}>
      <Handle type="target" position={Position.Top} style={hiddenHandle} />
      <Handle type="source" position={Position.Bottom} style={hiddenHandle} />
    </div>
  );
});

const nodeTypes = { person: PersonCardNode, union: UnionNode };

function Inner({ graph, personById, initialFocusId, filter, personCount }: Props) {
  const router = useRouter();
  const { setCenter } = useReactFlow();

  const [compareA, setCompareA] = useState<string | null>(null);
  const [compare, setCompare] = useState<CompareState | null>(null);
  const [modalPersonId, setModalPersonId] = useState<string | null>(null);
  // The person the layout is re-rooted on: their bloodline takes the center
  // spine and unrelated branches are dimmed and pushed aside. Starts at the
  // initial focus (the viewer or a ?focus= target) and follows card clicks.
  const [focusId, setFocusId] = useState(initialFocusId);

  const layout = useMemo(
    () => layoutFamilyGraph(graph, focusId),
    [graph, focusId],
  );
  const idx = useMemo(() => indexGraph(graph), [graph]);

  // id -> center point, for recentering on click and on mount.
  const centers = useMemo(() => {
    const m = new Map<string, { x: number; y: number }>();
    for (const n of layout.nodes) {
      m.set(n.id, { x: n.x + n.width / 2, y: n.y + n.height / 2 });
    }
    return m;
  }, [layout]);

  const visibleIds = useMemo(() => {
    if (!isFilterActive(filter)) return null;
    const set = new Set<string>();
    for (const p of graph.persons) {
      const row = personById[p.id];
      if (row && matchesFilter(row, filter)) set.add(p.id);
    }
    return set;
  }, [graph, personById, filter]);

  const nodes: Node[] = useMemo(() => {
    return layout.nodes.map((n) => {
      if (n.kind === "union") {
        return {
          id: n.id,
          type: "union",
          position: { x: n.x, y: n.y },
          data: {},
          draggable: false,
          selectable: false,
        } satisfies Node;
      }
      const row = personById[n.id];
      const data: PersonNodeData = {
        label: row?.displayName ?? n.id,
        photoUrl: row?.photoUrl ?? null,
        dob: row?.dob ?? null,
        dod: row?.dod ?? null,
        isPlaceholder: row?.isPlaceholder ?? false,
        dim: (!!visibleIds && !visibleIds.has(n.id)) || n.unrelated,
        selected: compareA === n.id,
      };
      return {
        id: n.id,
        type: "person",
        position: { x: n.x, y: n.y },
        data,
        draggable: false,
      } satisfies Node;
    });
  }, [layout, personById, visibleIds, compareA]);

  const edges: Edge[] = useMemo(
    () =>
      layout.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        type: "smoothstep",
        style: { stroke: "var(--rule)" },
      })),
    [layout],
  );

  // Keep the layout root in sync with the externally-supplied focus (the
  // ?focus= target, or the id we navigate to after adding a person, which
  // changes the prop without remounting). React's documented way to reset
  // state from a changing prop is a render-phase adjustment, not an effect.
  // Card clicks update focusId directly in onNodeClick.
  const [seenInitial, setSeenInitial] = useState(initialFocusId);
  if (initialFocusId !== seenInitial) {
    setSeenInitial(initialFocusId);
    setFocusId(initialFocusId);
  }

  // Center the camera on the focused person. Because re-rooting places the
  // focus at x≈0, reading from the freshly-recomputed `centers` lands the
  // camera correctly after every reshuffle. The initial center waits for
  // onInit so React Flow has measured the pane.
  const inited = useRef(false);
  const lastCentered = useRef<string | null>(null);

  const onInit = useCallback(
    (instance: ReactFlowInstance) => {
      inited.current = true;
      const c = centers.get(focusId);
      if (c) instance.setCenter(c.x, c.y, { zoom: 0.9, duration: 0 });
      lastCentered.current = focusId;
    },
    [centers, focusId],
  );

  useEffect(() => {
    if (!inited.current) return;
    if (lastCentered.current === focusId) return;
    const c = centers.get(focusId);
    if (!c) return;
    setCenter(c.x, c.y, { zoom: 0.9, duration: 400 });
    lastCentered.current = focusId;
  }, [centers, focusId, setCenter]);

  const onNodeClick = useCallback(
    (e: React.MouseEvent, node: Node) => {
      if (node.type !== "person") return;
      const id = node.id;

      // Expand icon → modal.
      const target = e.target as HTMLElement | null;
      if (target?.closest?.("[data-expand]")) {
        setModalPersonId(id);
        return;
      }

      // Shift-click a second card → relationship compare.
      const aPrev = compareA;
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

      // Plain click → re-root the layout on this person and set compare anchor.
      // The camera follows via the focus-centering effect once the layout
      // reshuffles (focus lands at x≈0).
      setFocusId(id);
      setCompareA(id);
      setCompare(null);
    },
    [compareA, idx, personById],
  );

  // ESC clears compare.
  useEffect(() => {
    if (!compare) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setCompare(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compare]);

  return (
    <div className="relative flex flex-col h-full min-h-0">
      <div className="text-[12px] text-foreground-faint mb-2 shrink-0">
        Tip: click a card to center it,{" "}
        <kbd className="px-1 border border-rule rounded-[3px]">Shift</kbd>+click
        another to compare relationships. Drag to pan, scroll to zoom.
        {compareA && !compare && (
          <span className="ml-2">
            Comparing from{" "}
            <strong>{personById[compareA]?.displayName ?? compareA}</strong> —
            shift-click someone else.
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
        <div className="mb-3 shrink-0 rounded-[6px] border border-accent/40 bg-surface-elevated px-4 py-3 flex items-start gap-3">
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
              onClick={() =>
                router.push(`/compare?a=${compare.aId}&b=${compare.bId}`)
              }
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
      <div className="relative flex-1 min-h-0 w-full rounded-[8px] border border-rule bg-surface overflow-hidden">
        <ReactFlow
          className="ft-graph"
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onInit={onInit}
          onNodeClick={onNodeClick}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          minZoom={0.1}
          maxZoom={2}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={28} color="var(--rule)" />
          <Controls showInteractive={false} />
          <MiniMap position="top-right" pannable zoomable nodeStrokeWidth={2} />
        </ReactFlow>
        <div className="absolute bottom-2 right-2 z-10 pointer-events-none rounded-[4px] border border-rule bg-surface/85 backdrop-blur-sm px-2 py-1 text-[12px] text-foreground-soft tabular">
          {personCount} {personCount === 1 ? "person" : "people"}
        </div>
      </div>
      <PersonModal
        personId={modalPersonId}
        personById={personById}
        graph={graph}
        onClose={() => setModalPersonId(null)}
      />
    </div>
  );
}

export function FamilyGraphCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <Inner {...props} />
    </ReactFlowProvider>
  );
}

function formatDates(dob: string | null, dod: string | null): string {
  if (!dob && !dod) return "";
  const a = dob ? dob.slice(0, 4) : "?";
  if (!dod) return a;
  return `${a}–${dod.slice(0, 4)}`;
}
