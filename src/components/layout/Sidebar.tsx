"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/people", label: "Directory" },
  { href: "/tree", label: "Tree" },
  { href: "/compare", label: "Compare" },
];

const ADMIN_NAV = [{ href: "/admin", label: "Admin" }];

export function Sidebar({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();

  const renderLink = (item: { href: string; label: string }) => {
    const active = pathname === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        className={cn(
          "group flex items-center justify-between py-2 -mx-2 px-2 rounded-sm text-[14px] transition-colors duration-150",
          active
            ? "text-foreground bg-surface"
            : "text-foreground-soft hover:text-foreground hover:bg-surface",
        )}
      >
        <span>{item.label}</span>
        {active && (
          <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
        )}
      </Link>
    );
  };

  return (
    <aside className="hidden md:flex w-56 shrink-0 flex-col gap-8 pt-8 pb-6 pr-6 border-r border-rule self-stretch">
      <nav className="flex flex-col gap-0.5">
        <div className="small-caps mb-2 px-0">Navigate</div>
        {NAV.map(renderLink)}
      </nav>

      {isAdmin && (
        <nav className="flex flex-col gap-0.5">
          <div className="small-caps mb-2">Manage</div>
          {ADMIN_NAV.map(renderLink)}
          <Link
            href="/settings"
            className="py-2 -mx-2 px-2 text-[14px] text-foreground-soft hover:text-foreground rounded-sm"
          >
            Settings
          </Link>
        </nav>
      )}

      <div className="mt-auto pt-6 border-t border-rule">
        <div className="small-caps mb-2">Contact</div>
        <p className="text-[13px] text-foreground-soft leading-snug">
          Issues, or need access?{" "}
          <a
            href="mailto:owner@example.com"
            className="text-accent hover:text-accent-hover underline-offset-2 hover:underline break-all"
          >
            owner@example.com
          </a>
        </p>
      </div>
    </aside>
  );
}
