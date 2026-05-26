import { auth } from "./config";
import { notFound, redirect } from "next/navigation";

/** Require an authenticated session. Redirects to /login if not. */
export async function requireSession() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session;
}

/** Require an admin role. Returns 404 (not 403) so admin endpoints aren't advertised. */
export async function requireAdmin() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "admin") notFound();
  return session;
}

export async function getSession() {
  return auth();
}
