"use client";

import { useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
  ReactFlowProvider,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { buildTree } from "./layout";
import { PersonNode } from "./PersonNode";
import type { FamilyGraph } from "@/lib/kinship";

const nodeTypes = { personNode: PersonNode };

export interface CanvasMeta {
  [id: string]: {
    displayName: string;
    photoUrl: string | null;
    dob: string | null;
    dod: string | null;
    isLiving: boolean;
    isPlaceholder: boolean;
  };
}

export function GraphCanvas({
  graph,
  meta,
  initialFocusId,
}: {
  graph: FamilyGraph;
  meta: CanvasMeta;
  initialFocusId: string;
}) {
  const [focusId, setFocusId] = useState(initialFocusId);
  const [depth, setDepth] = useState(3);
  const [showPartners, setShowPartners] = useState(true);
  const [showSiblings, setShowSiblings] = useState(true);
  const [direction, setDirection] = useState<"both" | "ancestors" | "descendants">("both");

  const { nodes, edges } = useMemo(() => {
    return buildTree(
      graph,
      {
        focusId,
        depth,
        showPartners,
        showSiblings,
        ancestorsOnly: direction === "ancestors",
        descendantsOnly: direction === "descendants",
      },
      meta,
    );
  }, [graph, meta, focusId, depth, showPartners, showSiblings, direction]);

  const rfNodes = nodes as unknown as Node[];
  const rfEdges = edges.map<Edge>((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    type: e.type === "partner" ? "straight" : "smoothstep",
    animated: false,
    style: edgeStyle(e),
  }));

  const sortedPeople = Object.entries(meta).sort((a, b) =>
    a[1].displayName.localeCompare(b[1].displayName),
  );

  return (
    <div className="flex flex-col h-[calc(100vh-220px)] min-h-[500px] border border-rule rounded-[8px] overflow-hidden bg-surface">
      <div className="flex flex-wrap items-center gap-4 px-4 py-3 border-b border-rule bg-surface-elevated">
        <div className="flex items-center gap-2 text-[13px]">
          <label className="small-caps">Focus</label>
          <select
            value={focusId}
            onChange={(e) => setFocusId(e.currentTarget.value)}
            className="h-8 px-2 bg-transparent border-b border-rule focus:border-accent focus:outline-none text-[13px] max-w-[200px]"
          >
            {sortedPeople.map(([id, m]) => (
              <option key={id} value={id}>
                {m.displayName}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2 text-[13px]">
          <label className="small-caps">Depth</label>
          <input
            type="range"
            min={1}
            max={10}
            value={depth}
            onChange={(e) => setDepth(Number(e.currentTarget.value))}
            className="accent-[color:var(--accent)]"
          />
          <span className="text-foreground-soft tabular">{depth}</span>
        </div>
        <label className="flex items-center gap-1.5 text-[12px] text-foreground-soft">
          <input
            type="checkbox"
            checked={showPartners}
            onChange={(e) => setShowPartners(e.currentTarget.checked)}
          />
          Partners
        </label>
        <label className="flex items-center gap-1.5 text-[12px] text-foreground-soft">
          <input
            type="checkbox"
            checked={showSiblings}
            onChange={(e) => setShowSiblings(e.currentTarget.checked)}
          />
          Siblings
        </label>
        <div className="flex items-center gap-1">
          {(["both", "ancestors", "descendants"] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDirection(d)}
              className={`h-7 px-2.5 text-[11px] rounded-sm border transition-colors duration-100 ${
                direction === d
                  ? "border-accent text-accent"
                  : "border-rule text-foreground-soft hover:text-foreground"
              }`}
            >
              {d === "both" ? "Both" : d === "ancestors" ? "↑ Ancestors" : "↓ Descendants"}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1">
        <ReactFlowProvider>
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
            fitView
            minZoom={0.2}
            maxZoom={1.6}
            nodesDraggable={false}
            edgesFocusable={false}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={28} color="var(--rule)" />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              maskColor="rgba(0,0,0,0.06)"
              nodeStrokeColor="var(--rule)"
              nodeColor="var(--photo-tint)"
            />
          </ReactFlow>
        </ReactFlowProvider>
      </div>
    </div>
  );
}

function edgeStyle(e: { type: string; data: { parentKind?: string; partnershipStatus?: string } }) {
  if (e.type === "partner") {
    return {
      stroke: e.data.partnershipStatus === "current" ? "var(--accent)" : "var(--foreground-faint)",
      strokeDasharray: e.data.partnershipStatus === "former" ? "4 4" : undefined,
      strokeWidth: 1.5,
    };
  }
  return {
    stroke: "var(--foreground-soft)",
    strokeDasharray: e.data.parentKind === "adoptive" ? "5 4" : undefined,
    strokeWidth: 1.2,
  };
}
