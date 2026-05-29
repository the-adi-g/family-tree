"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Tree" },
  { href: "/people", label: "Directory" },
  { href: "/compare", label: "Compare" },
  { href: "/person/new", label: "+ Add person" },
  { href: "/settings", label: "Settings" },
  { href: "/help", label: "Help" },
];

const ADMIN_NAV = [{ href: "/admin", label: "Admin" }];

export function MobileNavTrigger({ isAdmin = false }: { isAdmin?: boolean }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Close drawer whenever route changes
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      <button
        type="button"
        aria-label="Open navigation"
        onClick={() => setOpen(true)}
        className="md:hidden grid place-items-center h-9 w-9 -ml-2 rounded-sm text-foreground-soft hover:text-foreground hover:bg-surface"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M4 7h16M4 12h16M4 17h16"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {mounted && open &&
        createPortal(
          <div
            className="md:hidden fixed inset-0 z-[60] bg-foreground/50 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          >
            <aside
              className="absolute left-0 top-0 bottom-0 w-72 max-w-[80vw] bg-surface-elevated border-r border-rule shadow-2xl p-5 flex flex-col gap-6 page-fade"
              style={{ backgroundColor: "var(--surface-elevated)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-[20px]">Menu</span>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setOpen(false)}
                  className="w-8 h-8 grid place-items-center text-foreground-faint hover:text-foreground text-[20px] leading-none"
                >
                  ×
                </button>
              </div>
              <nav className="flex flex-col gap-0.5">
                <div className="small-caps mb-1">Navigate</div>
                {NAV.map((it) => (
                  <Link
                    key={it.href}
                    href={it.href}
                    className={cn(
                      "py-2.5 px-2 rounded-sm text-[15px] transition-colors",
                      pathname === it.href
                        ? "text-foreground bg-surface"
                        : "text-foreground-soft hover:text-foreground hover:bg-surface",
                    )}
                  >
                    {it.label}
                  </Link>
                ))}
              </nav>
              {isAdmin && (
                <nav className="flex flex-col gap-0.5">
                  <div className="small-caps mb-1">Manage</div>
                  {ADMIN_NAV.map((it) => (
                    <Link
                      key={it.href}
                      href={it.href}
                      className={cn(
                        "py-2.5 px-2 rounded-sm text-[15px] transition-colors",
                        pathname === it.href
                          ? "text-foreground bg-surface"
                          : "text-foreground-soft hover:text-foreground hover:bg-surface",
                      )}
                    >
                      {it.label}
                    </Link>
                  ))}
                </nav>
              )}
            </aside>
          </div>,
          document.body,
        )}
    </>
  );
}
