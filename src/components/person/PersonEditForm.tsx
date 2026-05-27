"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Field } from "@/components/design/Field";
import { Button } from "@/components/design/Button";
import { SectionLabel } from "@/components/design/Label";
import { PhotoUpload } from "@/components/person/PhotoUpload";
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

  const [firstName, setFirstName] = useState(person.firstName ?? "");
  const [lastName, setLastName] = useState(person.lastName ?? "");
  const [maidenName, setMaidenName] = useState(person.maidenName ?? "");
  const [nickname, setNickname] = useState(person.nickname ?? "");
  const [gender, setGender] = useState<EditablePerson["gender"]>(person.gender);
  const [dob, setDob] = useState(person.dob ?? "");
  const [dod, setDod] = useState(person.dod ?? "");
  const [isLiving, setIsLiving] = useState(person.isLiving);
  const [photoUrl, setPhotoUrl] = useState<string | null>(person.photoUrl);
  const [birthplace, setBirthplace] = useState(person.birthplace ?? "");
  const [occupation, setOccupation] = useState(person.occupation ?? "");
  const [bio, setBio] = useState(person.bio ?? "");

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!firstName.trim()) {
      setErr("First name is required.");
      return;
    }
    start(async () => {
      try {
        const patch: Partial<PersonInput> = {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          maidenName: maidenName.trim() || null,
          nickname: nickname.trim() || null,
          gender,
          dob: dob || null,
          dod: dod || null,
          isLiving: dod ? false : isLiving,
          photoUrl: photoUrl || null,
          birthplace: birthplace.trim() || null,
          occupation: occupation.trim() || null,
          bio: bio.trim() || null,
        };
        await updatePersonServer(person.id, patch);
        router.refresh();
        onSaved?.();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "save failed");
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
