import sharp from "sharp";
import { localAccess } from "@/lib/local";
import { albumPrefix, readAlbum, storeUpload } from "@/lib/album-storage";
import { handle, HttpError, json, requireSameOrigin } from "@/lib/private-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const maxUpload = 4 * 1024 * 1024;

export async function GET(req: Request) {
  return handle(async () => {
    if (!(await localAccess())) throw new HttpError(401, "请先登录。");
    return json(await readAlbum(albumPrefix(req)));
  });
}

async function readImage(req: Request) {
  const raw = req.body?.getReader();
  if (!raw) throw new HttpError(400, "请选择照片。");
  const parts: Uint8Array[] = [];
  let count = 0;
  for (;;) {
    const part = await raw.read();
    if (part.done) return Buffer.concat(parts);
    count += part.value.byteLength;
    if (count > maxUpload) {
      await raw.cancel();
      throw new HttpError(413, "处理后的照片超过 4 MB。");
    }
    parts.push(part.value);
  }
}

function textHeader(
  req: Request,
  header: string,
  fallback: string,
  max: number,
) {
  let text: string;
  try {
    text = decodeURIComponent(req.headers.get(header) ?? "").trim() || fallback;
  } catch {
    throw new HttpError(400, "照片标题或分组无效。");
  }
  if (text.length > max) throw new HttpError(400, "照片标题或分组太长。");
  return text;
}

export async function POST(req: Request) {
  return handle(async () => {
    requireSameOrigin(req);
    if (!(await localAccess())) throw new HttpError(401, "请先登录。");
    if (
      !["image/jpeg", "image/webp", "image/png"].includes(
        req.headers.get("content-type") ?? "",
      )
    ) {
      throw new HttpError(415, "请选择 JPEG、PNG 或 WebP 照片。");
    }
    if (Number(req.headers.get("content-length")) > maxUpload)
      throw new HttpError(413, "处理后的照片超过 4 MB。");
    const title = textHeader(req, "x-photo-title", "旅行随拍", 80);
    const group = textHeader(req, "x-photo-group", "旅行随拍", 32);
    const input = await readImage(req);
    const source = sharp(input, { limitInputPixels: 50_000_000 });
    let full;
    try {
      const meta = await source.metadata();
      if (!["jpeg", "png", "webp"].includes(meta.format ?? "")) throw Error();
      full = await source
        .rotate()
        .resize(2048, 2048, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 86 })
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new HttpError(
        422,
        "无法读取照片，请选择有效的 JPEG、PNG 或 WebP 文件。",
      );
    }
    const thumb = await sharp(full.data)
      .resize(640, 640, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();
    return json(
      await storeUpload(albumPrefix(req), full.data, thumb, {
        title,
        group,
        width: full.info.width,
        height: full.info.height,
      }),
      201,
    );
  });
}
