import { handle, json, requireSameOrigin } from "@/lib/private-api";
import {
  requireSoundtrackOwner,
  uploadLocalSoundtrack,
} from "@/lib/soundtrack";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const PUT = (request: Request) =>
  handle(async () => {
    requireSameOrigin(request);
    await requireSoundtrackOwner();
    await uploadLocalSoundtrack(request);
    return json({ ok: true });
  });
