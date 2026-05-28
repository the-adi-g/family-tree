/**
 * Minimal structured logger. Prefixes a scope and JSON-stringifies optional
 * context so logs are greppable in both the Next.js server console and the
 * browser. No deps, safe on client and server.
 */
type Ctx = Record<string, unknown> | undefined;

function fmt(ctx: Ctx): string {
  if (!ctx) return "";
  try {
    return " " + JSON.stringify(ctx);
  } catch {
    return " [uncloneable context]";
  }
}

export function logInfo(scope: string, msg: string, ctx?: Ctx): void {
  console.info(`[${scope}] ${msg}${fmt(ctx)}`);
}

export function logError(scope: string, msg: string, ctx?: Ctx): void {
  console.error(`[${scope}] ${msg}${fmt(ctx)}`);
}

/** Normalize an unknown thrown value to a string message. */
export function errMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
