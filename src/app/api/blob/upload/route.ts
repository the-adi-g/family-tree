import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { logError, logInfo, errMessage } from "@/lib/log";

const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
// Headroom above the client's ~1.5 MB downscale target so a legitimately
// compressed photo is never rejected at the token gate.
const MAX_SIZE = 4 * 1024 * 1024;

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => {
        const session = await auth();
        if (!session?.user) {
          logError("blob", "upload denied: no session");
          throw new Error("You must be signed in to upload photos.");
        }
        logInfo("blob", "issuing upload token", { userId: session.user.id });
        return {
          allowedContentTypes: ALLOWED_MIME,
          maximumSizeInBytes: MAX_SIZE,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ userId: session.user.id }),
        };
      },
      onUploadCompleted: async () => {
        // No-op: the URL is returned to the client which sends it via a
        // server action to update persons.photo_url.
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    const message = errMessage(e);
    logError("blob", "upload handler failed", { error: message });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
