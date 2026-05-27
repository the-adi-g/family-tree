"use client";

import { Command } from "cmdk";
import { useEffect, useId, useRef, useState } from "react";

export interface ComboboxPerson {
  id: string;
  displayName: string;
  firstName?: string;
  lastName?: string | null;
  nickname?: string | null;
  maidenName?: string | null;
  dob?: string | null;
  dod?: string | null;
  photoUrl?: string | null;
}

interface Props {
  people: ComboboxPerson[];
  value: string | null;
  onChange: (id: string | null) => void;
  placeholder?: string;
  excludeIds?: string[];
  disabled?: boolean;
  name?: string;
  required?: boolean;
  allowClear?: boolean;
}

export function PersonCombobox({
  people,
  value,
  onChange,
  placeholder = "Choose a person…",
  excludeIds,
  disabled,
  name,
  required,
  allowClear = true,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();

  const filtered = excludeIds?.length
    ? people.filter((p) => !excludeIds.includes(p.id))
    : people;

  const selected = value ? people.find((p) => p.id === value) ?? null : null;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    // focus input after the panel mounts
    requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(pid: string | null) {
    onChange(pid);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative">
      {name && (
        <input
          type="hidden"
          name={name}
          value={value ?? ""}
          required={required}
        />
      )}
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 h-10 px-3 rounded-[6px] border border-rule bg-surface-elevated text-[14px] text-foreground hover:border-foreground-faint focus:border-foreground focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {selected ? (
          <span className="flex items-center gap-2 min-w-0">
            <span className="h-6 w-6 rounded-[3px] overflow-hidden border border-rule grid place-items-center text-[10px] text-foreground-faint shrink-0"
              style={{ background: "var(--photo-tint)" }}>
              {selected.photoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={selected.photoUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                initials(selected.displayName)
              )}
            </span>
            <span className="truncate">{selected.displayName}</span>
          </span>
        ) : (
          <span className="text-foreground-faint">{placeholder}</span>
        )}
        <span className="text-foreground-faint shrink-0" aria-hidden>▾</span>
      </button>

      {open && (
        <div
          className="absolute z-40 mt-1 w-full rounded-[6px] border border-rule bg-surface-elevated shadow-lg overflow-hidden"
          style={{ animation: "page-fade-in 120ms ease-out both" }}
        >
          <Command label="Search people" shouldFilter={true}>
            <Command.Input
              ref={inputRef}
              placeholder="Type to search…"
              className="w-full h-10 px-3 bg-transparent text-foreground placeholder:text-foreground-faint border-b border-rule focus:outline-none text-[14px]"
            />
            <Command.List className="max-h-72 overflow-y-auto py-1">
              <Command.Empty className="px-3 py-4 text-foreground-faint text-[13px] text-center">
                No matches.
              </Command.Empty>
              {allowClear && value && (
                <Command.Item
                  value="__clear__"
                  onSelect={() => pick(null)}
                  className="px-3 py-2 flex items-center gap-2 text-[13px] text-foreground-faint cursor-pointer aria-selected:bg-surface"
                >
                  Clear selection
                </Command.Item>
              )}
              {filtered.map((p) => {
                const keywords = [
                  p.firstName,
                  p.lastName,
                  p.nickname,
                  p.maidenName,
                  p.displayName,
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <Command.Item
                    key={p.id}
                    value={`${p.displayName} ${keywords}`}
                    onSelect={() => pick(p.id)}
                    className="px-3 py-2 flex items-center gap-2 text-[13px] cursor-pointer aria-selected:bg-surface"
                  >
                    <div
                      className="h-6 w-6 rounded-[3px] overflow-hidden border border-rule grid place-items-center text-[10px] text-foreground-faint shrink-0"
                      style={{ background: "var(--photo-tint)" }}
                    >
                      {p.photoUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={p.photoUrl}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        initials(p.displayName)
                      )}
                    </div>
                    <div className="flex-1 min-w-0 truncate">{p.displayName}</div>
                    {p.dob && (
                      <div className="text-[11px] text-foreground-faint tabular shrink-0">
                        {p.dob.slice(0, 4)}
                        {p.dod ? `–${p.dod.slice(0, 4)}` : ""}
                      </div>
                    )}
                  </Command.Item>
                );
              })}
            </Command.List>
          </Command>
        </div>
      )}
    </div>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
