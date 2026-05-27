import Link from "next/link";
import { signOut } from "@/lib/auth/config";
import { SearchTrigger } from "./SearchTrigger";
import { MobileNavTrigger } from "./MobileNavTrigger";

export function TopBar({
  userEmail,
  isAdmin = false,
}: {
  userEmail: string | null;
  isAdmin?: boolean;
}) {
  return (
    <header className="border-b border-rule bg-background/80 backdrop-blur-sm sticky top-0 z-30">
      <div className="max-w-[1180px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3 sm:gap-6">
        <div className="flex items-center gap-2">
          <MobileNavTrigger isAdmin={isAdmin} />
          <Link
            href="/"
            className="font-display text-[22px] tracking-tight leading-none"
            style={{ fontFeatureSettings: '"liga", "dlig"' }}
          >
            <span className="font-medium">Khaandaan</span>
          </Link>
        </div>

        <SearchTrigger />

        <div className="flex items-center gap-2">
          {userEmail && (
            <>
              <Link
                href="/person/new"
                className="hidden sm:inline-flex h-9 px-3 items-center text-[13px] text-foreground bg-accent text-[#f5efe3] hover:bg-accent-hover rounded-sm transition-colors duration-150"
              >
                + Add person
              </Link>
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
            </>
          )}
        </div>
      </div>
    </header>
  );
}
