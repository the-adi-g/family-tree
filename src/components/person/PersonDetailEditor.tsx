"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/design/Button";
import {
  PersonEditForm,
  type EditablePerson,
} from "./PersonEditForm";
import { DeletePersonControl } from "./DeletePersonControl";

interface FullPerson {
  id: string;
  displayName: string;
  firstName: string;
  lastName: string | null;
  maidenName?: string | null;
  nickname?: string | null;
  gender: "male" | "female" | "other" | "unknown";
  dob: string | null;
  dod: string | null;
  isLiving: boolean;
  isPlaceholder: boolean;
  photoUrl: string | null;
  birthplace: string | null;
  occupation: string | null;
  bio: string | null;
  updatedAt: Date | string;
}

export function PersonDetailEditor({ person }: { person: FullPerson }) {
  const editable: EditablePerson = {
    ...person,
    maidenName: person.maidenName ?? null,
    nickname: person.nickname ?? null,
    updatedAt:
      typeof person.updatedAt === "string"
        ? person.updatedAt
        : person.updatedAt.toISOString(),
  };
  const router = useRouter();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <section className="border-t border-rule pt-6">
        <PersonEditForm
          person={editable}
          onSaved={() => setEditing(false)}
          onCancel={() => setEditing(false)}
        />
      </section>
    );
  }

  return (
    <section className="border-t border-rule pt-6 flex flex-wrap items-center gap-2 text-[13px]">
      <Button size="sm" onClick={() => setEditing(true)}>
        Edit details
      </Button>
      <DeletePersonControl
        personId={person.id}
        personName={person.displayName}
        onDeleted={() => router.push("/")}
      />
    </section>
  );
}
