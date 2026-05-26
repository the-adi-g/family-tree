"use client";

import { useState } from "react";
import { upload } from "@vercel/blob/client";
import imageCompression from "browser-image-compression";

export function PhotoUpload({
  personId,
  currentUrl,
  onUploaded,
}: {
  personId: string;
  currentUrl?: string | null;
  onUploaded: (url: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function handle(file: File) {
    setErr(null);
    setBusy(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.5,
        maxWidthOrHeight: 1600,
        useWebWorker: true,
      });
      const blob = await upload(
        `persons/${personId}/${compressed.name}`,
        compressed,
        {
          access: "public",
          handleUploadUrl: "/api/blob/upload",
        },
      );
      onUploaded(blob.url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="small-caps">Photo</label>
      <div className="flex items-center gap-4">
        <div
          className="h-20 w-20 rounded-[8px] border border-rule overflow-hidden grid place-items-center font-display text-sm text-foreground-faint"
          style={{ background: "var(--photo-tint)" }}
        >
          {currentUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentUrl}
              alt=""
              className="w-full h-full object-cover"
            />
          ) : (
            "—"
          )}
        </div>
        <label className="text-[13px] border border-rule rounded-[2px] px-3 py-2 cursor-pointer hover:border-foreground-faint">
          {busy ? "Uploading…" : currentUrl ? "Replace" : "Upload"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              if (f) void handle(f);
            }}
          />
        </label>
      </div>
      {err && <span className="text-xs text-accent">{err}</span>}
    </div>
  );
}
