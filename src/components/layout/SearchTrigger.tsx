"use client";

export function SearchTrigger() {
  return (
    <button
      type="button"
      onClick={() =>
        document.dispatchEvent(new CustomEvent("ft:open-search"))
      }
      className="hidden sm:flex flex-1 max-w-md items-center gap-3 h-9 px-3 rounded-[2px] border border-rule text-foreground-faint hover:border-foreground-faint hover:text-foreground-soft transition-colors duration-150"
      aria-label="Open search"
    >
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
        <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.3" />
        <path
          d="m11 11 3 3"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-[13px]">Search people…</span>
      <kbd className="ml-auto text-[11px] font-mono tracking-tight border border-rule px-1.5 py-0.5 rounded-sm">
        ⌘K
      </kbd>
    </button>
  );
}
