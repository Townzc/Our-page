import { handle } from "@/lib/private-api";
import { streamSoundtrack } from "@/lib/soundtrack";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = (request: Request) =>
  handle(() => streamSoundtrack(request));
export const HEAD = GET;
