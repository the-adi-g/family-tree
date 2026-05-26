/**
 * Hard-coded archive owner. Always admin, even if not on the allowlist.
 * Used as the seed person for an empty database.
 */
export const OWNER_EMAIL = "owner@example.com";

export const OWNER_SEED_PERSON = {
  firstName: "Aditya",
  lastName: "Gupta",
  displayName: "Aditya Gupta",
  dob: "2000-01-01",
  gender: "male" as const,
  isLiving: true,
};

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase().trim() === OWNER_EMAIL;
}
