import type { Relationship, Gender } from "./types";

const ORDINALS = [
  "",
  "1st",
  "2nd",
  "3rd",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th",
  "9th",
  "10th",
];

function ordinal(n: number) {
  if (n < ORDINALS.length) return ORDINALS[n]!;
  return `${n}th`;
}

function greatPrefix(generations: number) {
  // 1 = parent/child, 2 = grandparent/child, 3 = great-grandparent, …
  if (generations <= 1) return "";
  if (generations === 2) return "grand";
  const greats = generations - 2;
  // 3 = great-grand, 4 = great-great-grand, …
  return Array(greats).fill("great-").join("") + "grand";
}

function parentNoun(g: Gender, plural = false) {
  if (g === "male") return plural ? "fathers" : "father";
  if (g === "female") return plural ? "mothers" : "mother";
  return plural ? "parents" : "parent";
}

function childNoun(g: Gender, plural = false) {
  if (g === "male") return plural ? "sons" : "son";
  if (g === "female") return plural ? "daughters" : "daughter";
  return plural ? "children" : "child";
}

function siblingNoun(g: Gender) {
  if (g === "male") return "brother";
  if (g === "female") return "sister";
  return "sibling";
}

function spouseNoun(g: Gender) {
  if (g === "male") return "husband";
  if (g === "female") return "wife";
  return "spouse";
}

/** Parent's sibling. */
function piblingNoun(g: Gender) {
  if (g === "male") return "uncle";
  if (g === "female") return "aunt";
  return "aunt/uncle";
}

/** Sibling's child. */
function niblingNoun(g: Gender) {
  if (g === "male") return "nephew";
  if (g === "female") return "niece";
  return "niece/nephew";
}

/**
 * Render a Relationship to a human label. The `targetGender` is the
 * gender of the *destination* person (the "to" of relationship(from, to)).
 */
export function labelFor(
  rel: Relationship,
  targetGender: Gender = "unknown",
): string {
  switch (rel.kind) {
    case "self":
      return "self";

    case "ancestor": {
      const g = rel.generations ?? 1;
      const prefix = greatPrefix(g);
      const base = parentNoun(targetGender);
      const adopt = rel.adoptive ? " (adoptive)" : "";
      return prefix ? `${prefix}${base}${adopt}` : `${base}${adopt}`;
    }

    case "descendant": {
      const g = rel.generations ?? 1;
      const prefix = greatPrefix(g);
      const base = childNoun(targetGender);
      const adopt = rel.adoptive ? " (adoptive)" : "";
      return prefix ? `${prefix}${base}${adopt}` : `${base}${adopt}`;
    }

    case "sibling": {
      const halfPrefix = rel.half ? "half-" : "";
      return `${halfPrefix}${siblingNoun(targetGender)}`;
    }

    case "partner":
      return spouseNoun(targetGender);

    case "avuncular": {
      const gap = rel.generations ?? 1;
      // gap 1 = aunt/uncle, 2 = great-aunt/uncle, 3 = great-great-…
      const prefix = Array(Math.max(0, gap - 1)).fill("great-").join("");
      const half = rel.half ? "half-" : "";
      const base =
        rel.direction === "down"
          ? niblingNoun(targetGender)
          : piblingNoun(targetGender);
      return `${half}${prefix}${base}`;
    }

    case "cousin": {
      const degree = ordinal(rel.degree ?? 1);
      let base = `${degree} cousin`;
      // Half qualifier propagates one generation (= cousin degree 1)
      if (rel.half && (rel.degree ?? 1) === 1) base = `half-${base}`;
      const r = rel.removed ?? 0;
      if (r === 0) return base;
      if (r === 1) return `${base} once removed`;
      if (r === 2) return `${base} twice removed`;
      return `${base} ${r} times removed`;
    }

    case "in-law": {
      // Best-effort label: parent/sibling-in-law if generations==1 or sibling-like.
      if (rel.generations === 1) {
        return `${parentNoun(targetGender)}-in-law`;
      }
      if (rel.generations === 0) {
        return `${siblingNoun(targetGender)}-in-law`;
      }
      return "in-law";
    }

    case "step": {
      if (rel.generations === 1) return `step-${parentNoun(targetGender)}`;
      if (rel.generations === -1) return `step-${childNoun(targetGender)}`;
      if (rel.generations === 0) return `step-${siblingNoun(targetGender)}`;
      return "step-relative";
    }

    case "unrelated":
    default:
      return "unrelated";
  }
}
