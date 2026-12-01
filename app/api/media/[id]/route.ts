import { localAccess } from "@/lib/local";
import { albumPrefix, photoBytes } from "@/lib/album-storage";
import { handle, HttpError } from "@/lib/private-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return handle(async () => {
    if (!(await localAccess())) throw new HttpError(401, "请先登录。");
    const { id } = await params;
    const bytes = await photoBytes(
      albumPrefix(request),
      id,
      new URL(request.url).searchParams.get("size") === "thumb",
    );
    if (!bytes) throw new HttpError(404, "暂无这张照片。");
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        Vary: "Cookie",
      },
    });
  });
}
