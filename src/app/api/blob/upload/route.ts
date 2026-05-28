import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { logError, logInfo, errMessage } from "@/lib/log";

const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
// Headroom above the client's ~1.5 MB downscale target so a legitimately
// compressed photo is never rejected. Stays well under Vercel's ~4.5 MB
// serverless request-body limit, which bounds this server-side upload path.
const MAX_SIZE = 4 * 1024 * 1024;

// Server-side upload: the client POSTs the (already compressed) file here and
// we stream it to blob storage with put(). This deliberately avoids the
// @vercel/blob *client* upload flow, where the browser PUTs directly to the
// blob host and the upload only resolves after a server-to-server completion
// callback round-trips — a step that hangs/times out under deployment
// protection or cold callbacks. One POST to our own origin is far more
// reliable, and put() reads BLOB_READ_WRITE_TOKEN from the environment.
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user) {
      logError("blob", "upload denied: no session");
      return NextResponse.json(
        { error: "You must be signed in to upload photos." },
        { status: 401 },
      );
    }

    const form = await request.formData();
    const file = form.get("file");
    const personId = form.get("personId");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
    }
    if (!ALLOWED_MIME.includes(file.type)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, or WebP images are allowed." },
        { status: 400 },
      );
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "Image is too large after compression." },
        { status: 400 },
      );
    }

    const pathname = `persons/${typeof personId === "string" ? personId : "unknown"}/${file.name}`;
    logInfo("blob", "server upload start", {
      userId: session.user.id,
      bytes: file.size,
      type: file.type,
    });

    const blob = await put(pathname, file, {
      access: "public",
      addRandomSuffix: true,
      contentType: file.type,
    });

    logInfo("blob", "server upload done", { url: blob.url });
    return NextResponse.json({ url: blob.url });
  } catch (e) {
    const message = errMessage(e);
    logError("blob", "upload handler failed", { error: message });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
