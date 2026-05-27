import type { Person } from "@/lib/db/schema";

export type StatusFilter =
  | "all"
  | "living"
  | "deceased"
  | "placeholders"
  | "no-photo";

export interface PersonFilter {
  q?: string;
  yearFrom?: number;
  yearTo?: number;
  place?: string;
  occ?: string;
  status?: StatusFilter;
}

export const EMPTY_FILTER: PersonFilter = { status: "all" };

function ci(s: string | null | undefined, q: string): boolean {
  return !!s && s.toLowerCase().includes(q);
}

function yearOf(d: string | null | undefined): number | null {
  if (!d) return null;
  const y = Number(d.slice(0, 4));
  return Number.isFinite(y) ? y : null;
}

export function matchesFilter(p: Person, f: PersonFilter): boolean {
  const status = f.status ?? "all";
  if (status === "living" && !p.isLiving) return false;
  if (status === "deceased" && p.isLiving) return false;
  if (status === "placeholders" && !p.isPlaceholder) return false;
  if (status === "no-photo" && p.photoUrl) return false;

  if (f.yearFrom != null || f.yearTo != null) {
    const y = yearOf(p.dob);
    if (y == null) return false;
    if (f.yearFrom != null && y < f.yearFrom) return false;
    if (f.yearTo != null && y > f.yearTo) return false;
  }

  if (f.place) {
    if (!ci(p.birthplace, f.place.toLowerCase())) return false;
  }

  if (f.occ) {
    if (!ci(p.occupation, f.occ.toLowerCase())) return false;
  }

  if (f.q) {
    const q = f.q.toLowerCase();
    const hay =
      ci(p.displayName, q) ||
      ci(p.firstName, q) ||
      ci(p.lastName, q) ||
      ci(p.nickname, q) ||
      ci(p.maidenName, q) ||
      ci(p.bio, q) ||
      ci(p.occupation, q) ||
      ci(p.birthplace, q);
    if (!hay) return false;
  }

  return true;
}

export function isFilterActive(f: PersonFilter): boolean {
  return (
    !!f.q ||
    f.yearFrom != null ||
    f.yearTo != null ||
    !!f.place ||
    !!f.occ ||
    (!!f.status && f.status !== "all")
  );
}

export function filterFromSearchParams(
  sp: Record<string, string | string[] | undefined>,
): PersonFilter {
  const one = (k: string): string | undefined => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const num = (k: string): number | undefined => {
    const v = one(k);
    if (!v) return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };
  const status = one("status");
  return {
    q: one("q") || undefined,
    yearFrom: num("from"),
    yearTo: num("to"),
    place: one("place") || undefined,
    occ: one("occ") || undefined,
    status:
      status === "living" ||
      status === "deceased" ||
      status === "placeholders" ||
      status === "no-photo"
        ? status
        : "all",
  };
}
