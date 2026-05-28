"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/design/Button";
import { PhotoUpload } from "@/components/person/PhotoUpload";
import {
  PersonFields,
  toPersonCore,
  type PersonFieldValues,
} from "@/components/person/PersonFields";
import { updatePersonServer } from "@/app/actions/person";
import type { PersonInput } from "@/lib/persons/actions";

export interface EditablePerson {
  id: string;
  firstName: string;
  lastName: string | null;
  maidenName: string | null;
  nickname: string | null;
  gender: "male" | "female" | "other" | "unknown";
  dob: string | null;
  dod: string | null;
  isLiving: boolean;
  isPlaceholder: boolean;
  photoUrl: string | null;
  birthplace: string | null;
  occupation: string | null;
  bio: string | null;
  /** ISO timestamp the record was loaded at — used for optimistic locking. */
  updatedAt: string;
}

export function PersonEditForm({
  person,
  onSaved,
  onCancel,
}: {
  person: EditablePerson;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const savingRef = useRef(false);

  const [values, setValues] = useState<PersonFieldValues>({
    firstName: person.firstName ?? "",
    lastName: person.lastName ?? "",
    maidenName: person.maidenName ?? "",
    nickname: person.nickname ?? "",
    gender: person.gender,
    dob: person.dob ?? "",
    dod: person.dod ?? "",
    isLiving: person.isLiving,
    birthplace: person.birthplace ?? "",
    occupation: person.occupation ?? "",
    bio: person.bio ?? "",
  });
  const set = <K extends keyof PersonFieldValues>(
    key: K,
    value: PersonFieldValues[K],
  ) => setValues((v) => ({ ...v, [key]: value }));

  const [isPlaceholder, setIsPlaceholder] = useState(person.isPlaceholder);
  const [photoUrl, setPhotoUrl] = useState<string | null>(person.photoUrl);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setConflict(false);
    if (!values.firstName.trim()) {
      setErr("First name is required.");
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    start(async () => {
      try {
        const patch: Partial<PersonInput> = {
          ...toPersonCore(values),
          isPlaceholder,
          photoUrl: photoUrl || null,
        };
        const res = await updatePersonServer(person.id, patch, person.updatedAt);
        if (!res.ok) {
          if (res.code === "CONFLICT") setConflict(true);
          setErr(res.message);
          return;
        }
        router.refresh();
        onSaved?.();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "save failed");
      } finally {
        savingRef.current = false;
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-8">
      <section className="flex flex-col gap-4">
        <PhotoUpload
          personId={person.id}
          currentUrl={photoUrl}
          onUploaded={setPhotoUrl}
        />
      </section>

      <PersonFields values={values} set={set} />

      <section className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-[14px]">
          <input
            type="checkbox"
            checked={isPlaceholder}
            onChange={(e) => setIsPlaceholder(e.currentTarget.checked)}
          />
          Placeholder (a stand-in for an unknown person)
        </label>
        {person.isPlaceholder && isPlaceholder && (
          <p className="text-[12px] text-foreground-faint">
            This is a placeholder, usually auto-created to link siblings who
            share an unknown parent. Give it a real name and uncheck this to turn
            it into a full person.
          </p>
        )}
      </section>

      {err && (
        <div className="text-accent text-sm flex items-center gap-3">
          <span>{err}</span>
          {conflict && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => router.refresh()}
            >
              Reload latest
            </Button>
          )}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2 border-t border-rule">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
