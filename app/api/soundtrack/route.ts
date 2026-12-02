import { handle, HttpError, json, readJson } from "@/lib/private-api";
import {
  completeSoundtrack,
  prepareSoundtrack,
  requireSoundtrackOwner,
  soundtrackStatus,
} from "@/lib/soundtrack";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = () => handle(async () => json(await soundtrackStatus()));

export const POST = (request: Request) =>
  handle(async () => {
    await requireSoundtrackOwner();
    const data = await readJson(request, 2048);
    if (data.action === "prepare")
      return json(await prepareSoundtrack(data.filename, data.size));
    if (data.action !== "complete")
      throw new HttpError(400, "未知的配乐操作。");
    await completeSoundtrack(data.id);
    return json({ available: true, canUpload: true });
  });
