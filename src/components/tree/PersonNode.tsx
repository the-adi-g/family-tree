"use client";

import { Handle, Position } from "@xyflow/react";
import { cn } from "@/lib/utils";
import Link from "next/link";

interface NodeData {
  label: string;
  photoUrl?: string | null;
  dob?: string | null;
  dod?: string | null;
  isLiving?: boolean;
  isPlaceholder?: boolean;
  isFocus?: boolean;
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

export function PersonNode({ id, data }: { id: string; data: NodeData }) {
  const span = data.dob
    ? `${data.dob.slice(0, 4)}${data.dod ? `–${data.dod.slice(0, 4)}` : data.isLiving === false ? "–?" : ""}`
    : null;
  return (
    <div
      className={cn(
        "w-[200px] h-[76px] bg-surface-elevated border rounded-[8px] flex items-center gap-2.5 px-3 shadow-[0_1px_0_rgba(0,0,0,0.03)] transition-transform duration-100",
        data.isFocus ? "border-accent" : "border-rule hover:border-foreground-faint",
        "hover:scale-[1.02]",
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-rule !border-0 !w-1.5 !h-1.5" />
      <div
        className="h-12 w-12 rounded-[6px] overflow-hidden border border-rule grid place-items-center text-[11px] text-foreground-faint font-display"
        style={{ background: "var(--photo-tint)" }}
      >
        {data.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.photoUrl} alt="" className="w-full h-full object-cover" />
        ) : data.isPlaceholder ? (
          "·"
        ) : (
          initials(data.label)
        )}
      </div>
      <div className="min-w-0 flex-1">
        <Link
          href={`/person/${id}`}
          className="block font-display text-[14px] leading-tight truncate hover:text-accent transition-colors duration-100"
        >
          {data.label}
        </Link>
        {span && (
          <div className="text-[11px] text-foreground-faint tabular mt-0.5">
            {span}
          </div>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-rule !border-0 !w-1.5 !h-1.5" />
    </div>
  );
}
