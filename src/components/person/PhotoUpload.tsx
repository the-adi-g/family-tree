"use client";

import { useState } from "react";
import imageCompression from "browser-image-compression";
import { logError, logInfo, errMessage } from "@/lib/log";

/** Reject if a promise hasn't settled within `ms`, so the UI can't hang. */
function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)),
      ms,
    );
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

// Keep the downscaled file comfortably under the server's size cap so a
// legitimately large photo is scaled down instead of rejected.
const TARGET_MAX_MB = 1.5;
const TARGET_MAX_DIM = 1600;
const COMPRESS_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 60_000;

async function compress(file: File): Promise<File> {
  const opts = { maxSizeMB: TARGET_MAX_MB, maxWidthOrHeight: TARGET_MAX_DIM };
  try {
    return await withTimeout(
      imageCompression(file, { ...opts, useWebWorker: true }),
      COMPRESS_TIMEOUT_MS,
      "image processing",
    );
  } catch (e) {
    // The web worker can fail to instantiate (CSP/bundler quirks) and stall;
    // retry once on the main thread before giving up.
    logInfo("photo", "worker compression failed; retrying on main thread", {
      error: errMessage(e),
    });
    return withTimeout(
      imageCompression(file, { ...opts, useWebWorker: false }),
      COMPRESS_TIMEOUT_MS,
      "image processing",
    );
  }
}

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
      logInfo("photo", "compress start", { bytes: file.size, type: file.type });
      const compressed = await compress(file);
      logInfo("photo", "compress done", {
        beforeBytes: file.size,
        afterBytes: compressed.size,
      });

      logInfo("photo", "upload start", { name: compressed.name });
      const form = new FormData();
      form.append("file", compressed);
      form.append("personId", personId);
      const res = await withTimeout(
        fetch("/api/blob/upload", { method: "POST", body: form }),
        UPLOAD_TIMEOUT_MS,
        "upload",
      );
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error ?? `Upload failed (${res.status})`);
      }
      logInfo("photo", "upload done", { url: data.url });
      onUploaded(data.url);
    } catch (e) {
      const msg = errMessage(e);
      logError("photo", "upload failed", { personId, error: msg });
      setErr(msg);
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
