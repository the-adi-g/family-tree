import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";
import { signOut } from "@/lib/auth/config";
import { SearchTrigger } from "./SearchTrigger";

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

        <SearchTrigger />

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
