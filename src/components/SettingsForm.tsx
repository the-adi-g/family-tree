"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/design/Button";
import { SectionLabel } from "@/components/design/Label";
import { useTheme } from "@/components/layout/ThemeProvider";
import { linkOwnPerson } from "@/app/actions/admin";

export function SettingsForm({
  email,
  currentPersonId,
  persons,
}: {
  email: string;
  currentPersonId: string | null;
  persons: { id: string; displayName: string }[];
}) {
  const [pending, start] = useTransition();
  const [personId, setPersonId] = useState(currentPersonId ?? "");
  const [saved, setSaved] = useState(false);
  const { theme, setTheme } = useTheme();

  function save() {
    if (!personId) return;
    start(async () => {
      await linkOwnPerson(personId);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    });
  }

  return (
    <div className="flex flex-col gap-12 max-w-xl">
      <section className="flex flex-col gap-3">
        <SectionLabel>Account</SectionLabel>
        <div className="text-[14px] text-foreground-soft">
          Signed in as <span className="text-foreground">{email}</span>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionLabel>Link your node</SectionLabel>
        <p className="text-foreground-soft text-[14px]">
          Choose which person in the archive is you. The app will use this to
          label every relationship as &quot;your father&quot;, &quot;your 2nd
          cousin&quot;, etc.
        </p>
        <div className="flex items-end gap-3">
          <div className="flex-1 flex flex-col gap-1.5">
            <label className="small-caps">You are</label>
            <select
              value={personId}
              onChange={(e) => setPersonId(e.currentTarget.value)}
              className="h-10 px-2 bg-transparent border-b border-rule focus:border-accent focus:outline-none text-[15px]"
            >
              <option value="">— pick —</option>
              {persons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                </option>
              ))}
            </select>
          </div>
          <Button onClick={save} disabled={!personId || pending}>
            Save
          </Button>
        </div>
        {saved && <span className="text-accent text-[13px]">✓ saved</span>}
      </section>

      <section className="flex flex-col gap-3">
        <SectionLabel>Appearance</SectionLabel>
        <div className="flex items-center gap-2">
          {(["light", "dark"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTheme(t)}
              className={`h-9 px-4 text-[13px] rounded-sm border ${
                theme === t
                  ? "border-accent text-accent"
                  : "border-rule text-foreground-soft hover:text-foreground"
              }`}
            >
              {t === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
