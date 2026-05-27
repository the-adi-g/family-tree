"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/design/Button";
import { deletePersonServer } from "@/app/actions/person";

export function DeletePersonControl({
  personId,
  personName,
  onDeleted,
}: {
  personId: string;
  personName: string;
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  function go() {
    setErr(null);
    start(async () => {
      try {
        await deletePersonServer(personId);
        router.refresh();
        onDeleted?.();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "delete failed");
        setConfirming(false);
      }
    });
  }

  if (err) {
    return (
      <div className="flex flex-col gap-2">
        <div className="text-[13px] text-accent">
          {err}
          {err.toLowerCase().includes("orphan") && (
            <>
              {" "}
              Please reach out to an admin to resolve.
            </>
          )}
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setErr(null)}
        >
          OK
        </Button>
      </div>
    );
  }

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="danger"
        size="sm"
        onClick={() => setConfirming(true)}
      >
        Delete person
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2 text-[13px]">
      <span className="text-foreground-soft">
        Delete <strong>{personName}</strong>?
      </span>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setConfirming(false)}
        disabled={pending}
      >
        Cancel
      </Button>
      <Button
        type="button"
        variant="danger"
        size="sm"
        onClick={go}
        disabled={pending}
      >
        {pending ? "Deleting…" : "Yes, delete"}
      </Button>
    </div>
  );
}
