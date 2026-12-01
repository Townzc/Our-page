import { readAtlasCatalog } from "@/lib/atlas-catalog";
import { journalSettings } from "@/lib/journal";
import { handle, json, requireMember } from "@/lib/private-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  return handle(async () => {
    await requireMember();
    return json(await readAtlasCatalog(journalSettings()));
  });
}
