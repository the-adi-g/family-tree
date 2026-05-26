import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";
import { signOut } from "@/lib/auth/config";

export function TopBar({ userEmail }: { userEmail: string | null }) {
  return (
    <header className="border-b border-rule bg-background/80 backdrop-blur-sm sticky top-0 z-30">
      <div className="max-w-[1180px] mx-auto px-6 h-14 flex items-center justify-between gap-6">
        <Link
          href="/"
          className="font-display text-[20px] tracking-tight leading-none"
          style={{ fontFeatureSettings: '"liga", "dlig"' }}
        >
          <span className="italic font-light">The</span>{" "}
          <span className="font-medium">Family</span>{" "}
          <span className="italic font-light">Archive</span>
        </Link>

        <button
          type="button"
          className="hidden sm:flex flex-1 max-w-md items-center gap-3 h-9 px-3 rounded-[2px] border border-rule text-foreground-faint hover:border-foreground-faint hover:text-foreground-soft transition-colors duration-150"
          aria-label="Open search"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
            <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.3" />
            <path d="m11 11 3 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
          <span className="text-[13px]">Search people…</span>
          <kbd className="ml-auto text-[11px] font-mono tracking-tight border border-rule px-1.5 py-0.5 rounded-sm">
            ⌘K
          </kbd>
        </button>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {userEmail && (
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button
                type="submit"
                title={userEmail}
                className="h-9 px-3 text-[13px] text-foreground-soft hover:text-foreground border border-rule rounded-sm hover:border-foreground-faint transition-colors duration-150"
              >
                Sign out
              </button>
            </form>
          )}
        </div>
      </div>
    </header>
  );
}
