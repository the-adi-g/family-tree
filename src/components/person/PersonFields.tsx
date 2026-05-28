"use client";

import { Field } from "@/components/design/Field";
import { SectionLabel } from "@/components/design/Label";

export type Gender = "male" | "female" | "other" | "unknown";

/** The fields shared by the add- and edit-person forms. */
export interface PersonFieldValues {
  firstName: string;
  lastName: string;
  maidenName: string;
  nickname: string;
  gender: Gender;
  dob: string;
  dod: string;
  isLiving: boolean;
  birthplace: string;
  occupation: string;
  bio: string;
}

export const emptyPersonFields: PersonFieldValues = {
  firstName: "",
  lastName: "",
  maidenName: "",
  nickname: "",
  gender: "unknown",
  dob: "",
  dod: "",
  isLiving: true,
  birthplace: "",
  occupation: "",
  bio: "",
};

/**
 * Normalize the raw form values into the trimmed, null-where-empty shape both
 * createPerson and updatePerson expect. (Photo and placeholder are owned by the
 * edit form and added by the caller.)
 */
export function toPersonCore(v: PersonFieldValues) {
  return {
    firstName: v.firstName.trim(),
    lastName: v.lastName.trim(),
    maidenName: v.maidenName.trim() || null,
    nickname: v.nickname.trim() || null,
    gender: v.gender,
    dob: v.dob || null,
    dod: v.dod || null,
    isLiving: v.dod ? false : v.isLiving,
    birthplace: v.birthplace.trim() || null,
    occupation: v.occupation.trim() || null,
    bio: v.bio.trim() || null,
  };
}

export function PersonFields({
  values,
  set,
}: {
  values: PersonFieldValues;
  set: <K extends keyof PersonFieldValues>(
    key: K,
    value: PersonFieldValues[K],
  ) => void;
}) {
  return (
    <>
      <section className="flex flex-col gap-4">
        <SectionLabel>Person</SectionLabel>
        <div className="grid grid-cols-2 gap-4">
          <Field
            label="First name"
            value={values.firstName}
            onChange={(e) => set("firstName", e.currentTarget.value)}
            required
            autoFocus
          />
          <Field
            label="Last name"
            value={values.lastName}
            onChange={(e) => set("lastName", e.currentTarget.value)}
          />
          <Field
            label="Maiden name"
            value={values.maidenName}
            onChange={(e) => set("maidenName", e.currentTarget.value)}
          />
          <Field
            label="Nickname"
            value={values.nickname}
            onChange={(e) => set("nickname", e.currentTarget.value)}
          />
          <div className="flex flex-col gap-1.5">
            <label className="small-caps">Gender</label>
            <select
              value={values.gender}
              onChange={(e) => set("gender", e.currentTarget.value as Gender)}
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
            value={values.dob}
            onChange={(e) => set("dob", e.currentTarget.value)}
          />
          <Field
            label="Date of death"
            type="date"
            value={values.dod}
            onChange={(e) => set("dod", e.currentTarget.value)}
            hint="leave blank if living"
          />
          <label className="flex items-center gap-2 pt-6 text-[14px]">
            <input
              type="checkbox"
              checked={values.isLiving}
              disabled={!!values.dod}
              onChange={(e) => set("isLiving", e.currentTarget.checked)}
            />
            Still living
          </label>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <SectionLabel>Optional</SectionLabel>
        <Field
          label="Birthplace"
          value={values.birthplace}
          onChange={(e) => set("birthplace", e.currentTarget.value)}
        />
        <Field
          label="Occupation"
          value={values.occupation}
          onChange={(e) => set("occupation", e.currentTarget.value)}
        />
        <div className="flex flex-col gap-1.5">
          <label className="small-caps">Notes / bio</label>
          <textarea
            value={values.bio}
            onChange={(e) => set("bio", e.currentTarget.value)}
            rows={5}
            className="border-b border-rule bg-transparent p-2 text-[15px] font-display leading-relaxed focus:border-accent focus:outline-none resize-y"
          />
        </div>
      </section>
    </>
  );
}
