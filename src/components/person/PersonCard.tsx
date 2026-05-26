import Link from "next/link";
import { cn } from "@/lib/utils";

export interface PersonCardProps {
  id: string;
  displayName: string;
  dob?: string | null;
  dod?: string | null;
  isLiving?: boolean;
  isPlaceholder?: boolean;
  photoUrl?: string | null;
  relationship?: string | null;
  meta?: string | null;
  size?: "sm" | "md";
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

function lifeSpan(dob?: string | null, dod?: string | null, isLiving?: boolean) {
  if (!dob && !dod) return null;
  const y = (d?: string | null) => (d ? d.slice(0, 4) : "");
  if (dod) return `${y(dob) || "?"} – ${y(dod)}`;
  if (isLiving === false) return `${y(dob) || "?"} – ?`;
  return `b. ${y(dob)}`;
}

export function PersonCard({
  id,
  displayName,
  dob,
  dod,
  isLiving,
  isPlaceholder,
  photoUrl,
  relationship,
  meta,
  size = "md",
}: PersonCardProps) {
  const span = lifeSpan(dob, dod, isLiving);
  return (
    <Link
      href={`/person/${id}`}
      className={cn(
        "group flex items-center gap-3 rounded-[8px] border border-rule bg-surface-elevated px-3 py-2 hover:border-foreground-faint transition-colors duration-150",
        size === "sm" ? "" : "px-4 py-3",
      )}
    >
      <div
        className={cn(
          "shrink-0 rounded-[6px] overflow-hidden grid place-items-center text-foreground-faint font-display border border-rule",
          size === "sm" ? "h-9 w-9 text-[12px]" : "h-12 w-12 text-[14px]",
        )}
        style={{ background: "var(--photo-tint)" }}
        aria-hidden
      >
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="" className="w-full h-full object-cover" />
        ) : isPlaceholder ? (
          "·"
        ) : (
          initials(displayName)
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div
          className={cn(
            "font-display tracking-tight truncate",
            size === "sm" ? "text-[15px]" : "text-[17px]",
          )}
        >
          {displayName}
        </div>
        <div className="flex items-center gap-2 text-[12px] text-foreground-faint tabular">
          {relationship && (
            <span className="text-accent">{relationship}</span>
          )}
          {relationship && span && <span>·</span>}
          {span && <span>{span}</span>}
          {meta && (
            <>
              <span>·</span>
              <span>{meta}</span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
