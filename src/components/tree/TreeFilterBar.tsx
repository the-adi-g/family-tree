"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { StatusFilter } from "@/lib/filters/personFilter";

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "living", label: "Living" },
  { value: "deceased", label: "Deceased" },
  { value: "placeholders", label: "Placeholders" },
  { value: "no-photo", label: "No photo" },
];

export function TreeFilterBar() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  const [q, setQ] = useState(sp.get("q") ?? "");
  const [from, setFrom] = useState(sp.get("from") ?? "");
  const [to, setTo] = useState(sp.get("to") ?? "");
  const [place, setPlace] = useState(sp.get("place") ?? "");
  const [occ, setOcc] = useState(sp.get("occ") ?? "");
  const [status, setStatus] = useState<StatusFilter>(
    (sp.get("status") as StatusFilter) || "all",
  );

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (place) params.set("place", place);
      if (occ) params.set("occ", occ);
      if (status && status !== "all") params.set("status", status);
      // preserve other params (e.g. focus)
      const focus = sp.get("focus");
      if (focus) params.set("focus", focus);
      const next = params.toString();
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    }, 250);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, from, to, place, occ, status]);

  const inputCls =
    "h-9 px-3 rounded-[5px] border border-rule bg-surface-elevated text-[13px] text-foreground placeholder:text-foreground-faint focus:outline-none focus:border-foreground";

  function reset() {
    setQ("");
    setFrom("");
    setTo("");
    setPlace("");
    setOcc("");
    setStatus("all");
  }

  const anyActive =
    !!q || !!from || !!to || !!place || !!occ || status !== "all";

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-[6px] border border-rule bg-surface p-2">
      <input
        type="text"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search name, bio, occupation…"
        className={`${inputCls} flex-1 min-w-[200px]`}
      />
      <input
        type="number"
        value={from}
        onChange={(e) => setFrom(e.target.value)}
        placeholder="Born from"
        className={`${inputCls} w-28`}
      />
      <input
        type="number"
        value={to}
        onChange={(e) => setTo(e.target.value)}
        placeholder="to"
        className={`${inputCls} w-24`}
      />
      <input
        type="text"
        value={place}
        onChange={(e) => setPlace(e.target.value)}
        placeholder="Birthplace"
        className={`${inputCls} w-40`}
      />
      <input
        type="text"
        value={occ}
        onChange={(e) => setOcc(e.target.value)}
        placeholder="Occupation"
        className={`${inputCls} w-36`}
      />
      <select
        value={status}
        onChange={(e) => setStatus(e.target.value as StatusFilter)}
        className={`${inputCls} w-36`}
      >
        {STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {anyActive && (
        <button
          type="button"
          onClick={reset}
          className="text-[12px] text-foreground-faint hover:text-foreground underline px-2"
        >
          Reset
        </button>
      )}
    </div>
  );
}
