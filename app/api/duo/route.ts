import { createHmac } from "node:crypto";
import { localPreview } from "@/lib/local";
import { handle, HttpError, json, requireMember, requireSameOrigin } from "@/lib/private-api";

export const dynamic = "force-dynamic";

// Fail closed if a server key was accidentally used as the publishable key.
function publicKey(key: string) {
  if (key.startsWith("sb_publishable_")) return true;
  try {
    return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "anon";
  } catch {
    return false;
  }
}

export const GET = (request: Request) =>
  handle(async () => {
    requireSameOrigin(request);
    await requireMember();
    if (await localPreview()) return json({ local: true });

    const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
    if (!publicKey(key)) throw new HttpError(503, "暂时无法连接游戏房间。");

    // A capability for ephemeral game packets only. Never send profile, album,
    // session, or letter data over this non-persistent Broadcast channel.
    const topic = createHmac("sha256", process.env.SUPABASE_SECRET_KEY!)
      .update(["our-atlas/duo/v1", process.env.OUR_PAGE_MEMBER_A_ID, process.env.OUR_PAGE_MEMBER_B_ID].join(":"))
      .digest("hex");
    const address = new URL("/realtime/v1/websocket", process.env.SUPABASE_URL);
    address.protocol = "wss:";
    address.search = new URLSearchParams({ apikey: key, vsn: "1.0.0" }).toString();
    return json({ url: address.href, topic: "realtime:duo-" + topic });
  });
