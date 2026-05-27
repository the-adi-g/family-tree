"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Tree" },
  { href: "/people", label: "Directory" },
  { href: "/compare", label: "Compare" },
];

const MANAGE_NAV = [{ href: "/person/new", label: "+ Add person" }];

const ADMIN_NAV = [{ href: "/admin", label: "Admin" }];

const STORAGE_KEY = "khaandaan-sidebar-collapsed";

export function Sidebar({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setCollapsed(
      typeof window !== "undefined" &&
        window.localStorage.getItem(STORAGE_KEY) === "1",
    );
    setHydrated(true);
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      const next = !c;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore (private-mode)
      }
      return next;
    });
  };

  const renderLink = (item: { href: string; label: string }) => {
    const active = pathname === item.href;
    return (
      <Link
        key={item.href}
        href={item.href}
        title={collapsed ? item.label : undefined}
        className={cn(
          "group flex items-center py-2 -mx-2 px-2 rounded-sm text-[14px] transition-colors duration-150",
          collapsed ? "justify-center" : "justify-between",
          active
            ? "text-foreground bg-surface"
            : "text-foreground-soft hover:text-foreground hover:bg-surface",
        )}
      >
        {collapsed ? (
          <span className="font-display text-[15px]" aria-hidden>
            {item.label[0]}
          </span>
        ) : (
          <>
            <span>{item.label}</span>
            {active && (
              <span className="h-1 w-1 rounded-full bg-accent" aria-hidden />
            )}
          </>
        )}
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        "hidden md:flex shrink-0 flex-col gap-8 pt-6 pb-6 border-r border-rule self-stretch",
        // suppress width animation during initial render to avoid mismatch
        hydrated && "transition-[width] duration-150",
        collapsed ? "w-14 px-1" : "w-56 px-4",
      )}
    >
      <button
        type="button"
        onClick={toggle}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={collapsed ? "Expand" : "Collapse"}
        className={cn(
          "h-7 w-7 grid place-items-center rounded-full border border-rule text-foreground-soft hover:text-foreground hover:border-foreground-faint transition-colors duration-150 self-end",
          collapsed && "self-center",
        )}
      >
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
          <path
            d={collapsed ? "M6 4l4 4-4 4" : "M10 4l-4 4 4 4"}
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <nav className="flex flex-col gap-0.5">
        {!collapsed && <div className="small-caps mb-2 px-0">Navigate</div>}
        {NAV.map(renderLink)}
      </nav>

      <nav className="flex flex-col gap-0.5">
        {!collapsed && <div className="small-caps mb-2">Manage</div>}
        {MANAGE_NAV.map(renderLink)}
        {isAdmin && (
          <>
            {ADMIN_NAV.map(renderLink)}
            {renderLink({ href: "/settings", label: "Settings" })}
          </>
        )}
      </nav>

      {!collapsed && (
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
      )}
    </aside>
  );
}
