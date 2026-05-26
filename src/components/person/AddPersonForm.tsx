"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Field } from "@/components/design/Field";
import { Button } from "@/components/design/Button";
import { SectionLabel } from "@/components/design/Label";
import { createPersonServer } from "@/app/actions/person";
import type { ConnectionRequest } from "@/lib/persons/actions";

type ExistingPerson = { id: string; displayName: string };

export function AddPersonForm({
  existingPeople,
  prefillConnect,
  prefillKind,
  forceSeed = false,
}: {
  existingPeople: ExistingPerson[];
  prefillConnect?: string;
  prefillKind?: ConnectionRequest["kind"];
  /** When true, no connection picker — this is the empty-DB seed. */
  forceSeed?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const [connectId, setConnectId] = useState(prefillConnect ?? "");
  const [connectKind, setConnectKind] = useState<ConnectionRequest["kind"]>(
    prefillKind ?? "child",
  );

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [maidenName, setMaidenName] = useState("");
  const [nickname, setNickname] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "other" | "unknown">(
    "unknown",
  );
  const [dob, setDob] = useState("");
  const [dod, setDod] = useState("");
  const [isLiving, setIsLiving] = useState(true);
  const [birthplace, setBirthplace] = useState("");
  const [occupation, setOccupation] = useState("");
  const [bio, setBio] = useState("");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    start(async () => {
      try {
        let connection: ConnectionRequest | null = null;
        if (!forceSeed) {
          if (!connectId) {
            setErr("Pick someone this person is connected to.");
            return;
          }
          connection =
            connectKind === "spouse"
              ? { kind: "spouse", existingId: connectId }
              : connectKind === "sibling"
                ? { kind: "sibling", existingId: connectId }
                : connectKind === "parent"
                  ? { kind: "parent", existingId: connectId }
                  : { kind: "child", existingId: connectId };
        }
        const r = await createPersonServer(
          {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            maidenName: maidenName.trim() || null,
            nickname: nickname.trim() || null,
            gender,
            dob: dob || null,
            dod: dod || null,
            isLiving: dod ? false : isLiving,
            isPlaceholder: false,
            birthplace: birthplace.trim() || null,
            occupation: occupation.trim() || null,
            bio: bio.trim() || null,
          } as never,
          connection,
        );
        router.push(`/person/${r.id}`);
      } catch (e) {
        setErr(e instanceof Error ? e.message : "save failed");
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-8 max-w-xl">
      {!forceSeed && (
        <section className="flex flex-col gap-4">
          <SectionLabel>Connection</SectionLabel>
          <p className="text-foreground-soft text-[13px]">
            New people must be connected to an existing person in the tree.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="small-caps">Relation</label>
              <select
                value={connectKind}
                onChange={(e) =>
                  setConnectKind(e.currentTarget.value as ConnectionRequest["kind"])
                }
                className="h-10 px-2 border-b border-rule bg-transparent focus:border-accent focus:outline-none text-[15px]"
              >
                <option value="parent">is parent of</option>
                <option value="child">is child of</option>
                <option value="spouse">is spouse of</option>
                <option value="sibling">is sibling of</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="small-caps">Existing person</label>
              <select
                value={connectId}
                onChange={(e) => setConnectId(e.currentTarget.value)}
                className="h-10 px-2 border-b border-rule bg-transparent focus:border-accent focus:outline-none text-[15px]"
              >
                <option value="">— pick —</option>
                {existingPeople.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <SectionLabel>Person</SectionLabel>
        <div className="grid grid-cols-2 gap-4">
          <Field
            label="First name"
            value={firstName}
            onChange={(e) => setFirstName(e.currentTarget.value)}
            required
            autoFocus
          />
          <Field
            label="Last name"
            value={lastName}
            onChange={(e) => setLastName(e.currentTarget.value)}
          />
          <Field
            label="Maiden name"
            value={maidenName}
            onChange={(e) => setMaidenName(e.currentTarget.value)}
          />
          <Field
            label="Nickname"
            value={nickname}
            onChange={(e) => setNickname(e.currentTarget.value)}
          />
          <div className="flex flex-col gap-1.5">
            <label className="small-caps">Gender</label>
            <select
              value={gender}
              onChange={(e) =>
                setGender(e.currentTarget.value as typeof gender)
              }
              className="h-10 px-2 border-b border-rule bg-transparent focus:border-accent focus:outline-none text-[15px]"
            >
              <option value="unknown">unknown</option>
              <option value="male">male</option>
              <option value="female">female</option>
              <option value="other">other</option>
            </select>
          </div>
          <Field
            label="Date of birth"
            type="date"
            value={dob}
            onChange={(e) => setDob(e.currentTarget.value)}
          />
          <Field
            label="Date of death"
            type="date"
            value={dod}
            onChange={(e) => setDod(e.currentTarget.value)}
            hint="leave blank if living"
          />
          <label className="flex items-center gap-2 pt-6 text-[14px]">
            <input
              type="checkbox"
              checked={isLiving}
              disabled={!!dod}
              onChange={(e) => setIsLiving(e.currentTarget.checked)}
            />
            Still living
          </label>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionLabel>Optional</SectionLabel>
        <Field
          label="Birthplace"
          value={birthplace}
          onChange={(e) => setBirthplace(e.currentTarget.value)}
        />
        <Field
          label="Occupation"
          value={occupation}
          onChange={(e) => setOccupation(e.currentTarget.value)}
        />
        <div className="flex flex-col gap-1.5">
          <label className="small-caps">Notes / bio</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.currentTarget.value)}
            rows={5}
            className="border-b border-rule bg-transparent p-2 text-[15px] font-display leading-relaxed focus:border-accent focus:outline-none resize-y"
          />
        </div>
      </section>

      {err && <div className="text-accent text-sm">{err}</div>}

      <div className="flex justify-end gap-2 sticky bottom-0 bg-background/80 backdrop-blur-sm py-4 -mx-2 px-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.back()}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
