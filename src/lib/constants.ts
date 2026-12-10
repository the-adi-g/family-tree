/**
 * The archive owner. Always admin, even if not on the allowlist.
 *
 * Read from the environment so the address never lives in the repo. Set
 * OWNER_EMAIL, or BOOTSTRAP_ADMIN_EMAIL (which the deploy already has). If
 * neither is set there is no owner, and nobody gets automatic admin.
 */
export const OWNER_EMAIL = (
  process.env.OWNER_EMAIL ??
  process.env.BOOTSTRAP_ADMIN_EMAIL ??
  ""
)
  .toLowerCase()
  .trim();

/**
 * Where "contact" links point. A page rather than a mailto, so no address is
 * printed anywhere in the app. Set NEXT_PUBLIC_CONTACT_URL to override.
 */
export const CONTACT_URL =
  process.env.NEXT_PUBLIC_CONTACT_URL ?? "https://www.linkedin.com/in/adityagup/";

/** Always-seeded owner person row (created by `pnpm bootstrap`). */
export const OWNER_SEED_PERSON = {
  firstName: "Aditya",
  lastName: "Gupta",
  displayName: "Aditya Gupta",
  /** Optional, from the environment, so it isn't in the repo. */
  dob: process.env.OWNER_DOB ?? null,
  gender: "male" as const,
  isLiving: true,
};

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email || !OWNER_EMAIL) return false;
  return email.toLowerCase().trim() === OWNER_EMAIL;
}

/* ─────────────── Demo family (dev only) ───────────────
 * Seeded by `pnpm bootstrap` only when NODE_ENV !== "production" OR the
 * env var SEED_DEMO_FAMILY=1 is set. Prod stays empty except for Aditya;
 * real names get filled in by users.
 *
 * Each entry is identified by a `key` so edges below can reference them.
 */

export type DemoPersonKey =
  | "self"
  | "father"
  | "mother"
  | "brother"
  | "sister"
  | "wife"
  | "son"
  | "daughter"
  | "paternalGrandfather"
  | "paternalGrandmother"
  | "maternalGrandfather"
  | "maternalGrandmother"
  | "uncle"
  | "aunt";

export type DemoPerson = {
  key: DemoPersonKey;
  displayName: string;
  gender: "male" | "female" | "other" | "unknown";
};

/**
 * Demo persons. `self` is the owner (Aditya) — already seeded; the
 * bootstrap script links the rest to that row by key.
 */
export const DEMO_FAMILY: DemoPerson[] = [
  // generation +2
  { key: "paternalGrandfather", displayName: "Paternal Grandfather", gender: "male" },
  { key: "paternalGrandmother", displayName: "Paternal Grandmother", gender: "female" },
  { key: "maternalGrandfather", displayName: "Maternal Grandfather", gender: "male" },
  { key: "maternalGrandmother", displayName: "Maternal Grandmother", gender: "female" },
  // generation +1
  { key: "father", displayName: "Father", gender: "male" },
  { key: "mother", displayName: "Mother", gender: "female" },
  { key: "uncle", displayName: "Uncle (paternal)", gender: "male" },
  { key: "aunt", displayName: "Aunt (maternal)", gender: "female" },
  // generation 0
  { key: "wife", displayName: "Wife", gender: "female" },
  { key: "brother", displayName: "Brother", gender: "male" },
  { key: "sister", displayName: "Sister", gender: "female" },
  // generation -1
  { key: "son", displayName: "Son", gender: "male" },
  { key: "daughter", displayName: "Daughter", gender: "female" },
];

export const DEMO_FAMILY_PARENT_EDGES: Array<{
  parent: DemoPersonKey;
  child: DemoPersonKey;
  kind?: "biological" | "adoptive" | "step";
}> = [
  // grandparents → father + uncle
  { parent: "paternalGrandfather", child: "father" },
  { parent: "paternalGrandmother", child: "father" },
  { parent: "paternalGrandfather", child: "uncle" },
  { parent: "paternalGrandmother", child: "uncle" },
  // grandparents → mother + aunt
  { parent: "maternalGrandfather", child: "mother" },
  { parent: "maternalGrandmother", child: "mother" },
  { parent: "maternalGrandfather", child: "aunt" },
  { parent: "maternalGrandmother", child: "aunt" },
  // parents → me + siblings
  { parent: "father", child: "self" },
  { parent: "mother", child: "self" },
  { parent: "father", child: "brother" },
  { parent: "mother", child: "brother" },
  { parent: "father", child: "sister" },
  { parent: "mother", child: "sister" },
  // me + wife → kids
  { parent: "self", child: "son" },
  { parent: "wife", child: "son" },
  { parent: "self", child: "daughter" },
  { parent: "wife", child: "daughter" },
];

export const DEMO_FAMILY_PARTNERSHIPS: Array<{
  a: DemoPersonKey;
  b: DemoPersonKey;
  kind?: "marriage" | "partnership";
  status?: "current" | "former" | "widowed";
}> = [
  { a: "paternalGrandfather", b: "paternalGrandmother" },
  { a: "maternalGrandfather", b: "maternalGrandmother" },
  { a: "father", b: "mother" },
  { a: "self", b: "wife" },
];
