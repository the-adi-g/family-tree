import { auth } from "./config";
import { notFound, redirect } from "next/navigation";
import { logInfo } from "@/lib/log";

/**
 * Require an authenticated, *provisioned* session.
 *
 * An empty `id` means the JWT is valid but has no matching `users` row — e.g. a
 * leftover cookie after the dev DB was reset, or a revoked account. Such a
 * session can't be used safely (its empty id would blow up uuid queries), so we
 * bounce to /login, which re-runs the sign-in callback and re-provisions the
 * row. Redirects to /login if there's no session at all.
 */
export async function requireSession() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!session.user.id) {
    logInfo("auth", "session has no provisioned user row; re-login", {
      email: session.user.email ?? null,
    });
    redirect("/login");
  }
  return session;
}

/** Require an admin role. Returns 404 (not 403) so admin endpoints aren't advertised. */
export async function requireAdmin() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!session.user.id) {
    logInfo("auth", "session has no provisioned user row; re-login", {
      email: session.user.email ?? null,
    });
    redirect("/login");
  }
  if (session.user.role !== "admin") {
    logInfo("auth", "admin-only resource denied", {
      userId: session.user.id || null,
      email: session.user.email ?? null,
      role: session.user.role,
    });
    notFound();
  }
  return session;
}

export async function getSession() {
  return auth();
}
