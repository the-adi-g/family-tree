"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  widthClass?: string;
  ariaLabel?: string;
}

export function Modal({
  open,
  onClose,
  children,
  widthClass = "max-w-2xl",
  ariaLabel,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    // prevent body scroll behind the modal
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-start pt-[6vh] sm:pt-[8vh] px-3 bg-foreground/30 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{ animation: "page-fade-in 150ms ease-out both" }}
    >
      <div
        ref={panelRef}
        className={cn(
          "w-full rounded-[8px] border border-rule bg-surface-elevated shadow-xl overflow-hidden flex flex-col max-h-[88vh]",
          widthClass,
        )}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
