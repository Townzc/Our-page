import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { link, mkdir, open, stat, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { localPreview } from "./local";
import { HttpError, requireMember } from "./private-api";
import { getState, saveState } from "./store";
import { storageRequest } from "./supabase-storage";

// Slashes reserve this server-owned key outside the generic /api/state namespace.
const stateKey = "private/soundtrack/helpless";
const bucket = "our-atlas-soundtrack";
const maxSize = 32 * 1024 * 1024;
const mime = { mp3: "audio/mpeg", m4a: "audio/mp4" } as const;
type Track = { id: string; size: number; type: string };
const localDir = () =>
  path.join(
    process.env.OUR_PAGE_DATA_DIR ||
      path.join(homedir(), ".local/share/our-page"),
    "soundtrack",
  );

function trackFromId(id: unknown): Track {
  const match =
    typeof id === "string" &&
    /^([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.([1-9]\d{0,7})\.(mp3|m4a)$/.exec(
      id,
    );
  if (!match || Number(match[2]) > maxSize)
    throw new HttpError(400, "配乐文件编号无效。");
  return {
    id: match[0],
    size: Number(match[2]),
    type: mime[match[3] as keyof typeof mime],
  };
}

async function currentTrack() {
  const { value } = await getState(stateKey);
  return value === null ? null : trackFromId(value);
}

// Only called after member authentication, both in the page and the status route.
export async function hasSoundtrack() {
  return Boolean(await currentTrack());
}

export async function soundtrackStatus() {
  const member = await requireMember();
  return {
    available: await hasSoundtrack(),
    canUpload: member === "a",
  };
}

export async function requireSoundtrackOwner() {
  if ((await requireMember()) !== "a")
    throw new HttpError(403, "只有配乐上传者可以导入音频。");
}

async function ensureBucket() {
  const bucketInfo = () => storageRequest("bucket/" + bucket);
  let result = await bucketInfo();
  if (!result.ok) {
    const issue = await result.json().catch(() => ({}));
    if (
      result.status !== 404 &&
      Number(issue.statusCode) !== 404 &&
      issue.error !== "Bucket not found"
    )
      throw new HttpError(503, "无法读取私有配乐存储。");
    // A concurrent prepare may create the bucket first. Re-read its actual settings.
    await storageRequest("bucket", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: bucket,
        name: bucket,
        public: false,
        file_size_limit: maxSize,
        allowed_mime_types: Object.values(mime),
      }),
    });
    result = await bucketInfo();
  }
  const info = result.ok && (await result.json());
  if (
    !info ||
    info.public !== false ||
    Number(info.file_size_limit) !== maxSize ||
    !Array.isArray(info.allowed_mime_types) ||
    info.allowed_mime_types.length !== 2 ||
    !Object.values(mime).every((type) => info.allowed_mime_types.includes(type))
  )
    throw new HttpError(503, "私有配乐存储桶设置不完整。");
}

function signedStorageUrl(value: unknown, expectedPath: string) {
  if (typeof value !== "string") throw new Error("Missing signed URL");
  const url = new URL("/storage/v1" + value, process.env.SUPABASE_URL);
  if (
    url.pathname !== "/storage/v1/" + expectedPath ||
    !url.searchParams.get("token")
  )
    throw new Error("Invalid signed URL");
  return url.toString();
}

export async function prepareSoundtrack(filename: unknown, size: unknown) {
  const ext =
    typeof filename === "string" &&
    /\.(mp3|m4a)$/i.exec(filename)?.[1].toLowerCase();
  if (ext !== "mp3" && ext !== "m4a")
    throw new HttpError(415, "请选择 MP3 或 M4A 音频。");
  if (typeof size !== "number" || !Number.isSafeInteger(size) || size < 12)
    throw new HttpError(400, "音频文件为空或不完整。");
  if (size > maxSize) throw new HttpError(413, "音频须在 32 MB 以内。");
  if (await currentTrack()) throw new HttpError(409, "完整配乐已经导入。");

  const id = randomUUID() + "." + size + "." + ext;
  const headers = { "Content-Type": mime[ext] };
  if (await localPreview())
    return { id, uploadUrl: "/api/soundtrack/upload?id=" + id, headers };
  await ensureBucket();
  const endpoint = "object/upload/sign/" + bucket + "/" + id;
  const signed = await storageRequest(endpoint, {
    method: "POST",
    headers: { "x-upsert": "false" },
  });
  if (!signed.ok) throw new HttpError(503, "暂时无法开始上传。");
  return {
    id,
    uploadUrl: signedStorageUrl((await signed.json()).url, endpoint),
    headers,
  };
}

export async function uploadLocalSoundtrack(req: Request) {
  if (!(await localPreview())) throw new HttpError(404, "未找到此上传地址。");
  const track = trackFromId(new URL(req.url).searchParams.get("id"));
  if (req.headers.get("content-type") !== track.type)
    throw new HttpError(415, "文件类型不符。");
  if (
    (req.headers.has("content-length") &&
      Number(req.headers.get("content-length")) !== track.size) ||
    !req.body
  )
    throw new HttpError(400, "音频上传不完整。");
  if (await currentTrack()) throw new HttpError(409, "完整配乐已经导入。");
  const dir = localDir();
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const tmp = path.join(dir, randomUUID() + ".part");
  const file = await open(tmp, "wx", 0o600);
  const reader = req.body.getReader();
  try {
    let size = 0;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > track.size) {
        await reader.cancel();
        throw new HttpError(413, "文件超过申报大小。");
      }
      await file.writeFile(chunk.value);
    }
    if (size !== track.size) throw new HttpError(400, "音频上传不完整。");
    // A second PUT cannot replace bytes that have already been confirmed.
    await link(tmp, path.join(dir, track.id)).catch(
      (e: NodeJS.ErrnoException) => {
        if (e.code === "EEXIST") throw new HttpError(409, "这个文件已上传。");
        throw e;
      },
    );
  } finally {
    reader.releaseLock();
    await file.close();
    await unlink(tmp);
  }
}

async function readSignature(track: Track) {
  const end = Math.min(31, track.size - 1);
  if (await localPreview()) {
    const file = await open(path.join(localDir(), track.id), "r").catch(
      (e: NodeJS.ErrnoException) => {
        if (e.code === "ENOENT") throw new HttpError(409, "请先完成音频上传。");
        throw e;
      },
    );
    try {
      if ((await file.stat()).size !== track.size)
        throw new HttpError(400, "音频大小不符。");
      const head = Buffer.alloc(end + 1);
      const { bytesRead } = await file.read(head, 0, head.length, 0);
      return head.subarray(0, bytesRead);
    } finally {
      await file.close();
    }
  }

  const result = await storageRequest(
    "object/authenticated/" + bucket + "/" + track.id,
    {
      headers: { Range: "bytes=0-" + end },
    },
  );
  if (!result.ok) throw new HttpError(409, "请先完成音频上传。");
  if (
    result.status !== 206 ||
    result.headers.get("content-range") !==
      "bytes 0-" + end + "/" + track.size ||
    result.headers.get("content-type")?.split(";")[0] !== track.type
  ) {
    await result.body?.cancel();
    throw new HttpError(400, "上传的音频大小或格式不符。");
  }
  return Buffer.from(await result.arrayBuffer());
}

export async function completeSoundtrack(id: unknown) {
  const track = trackFromId(id);
  const existing = await currentTrack();
  const alreadyImported = () => new HttpError(409, "另一份完整配乐已经导入。");
  if (existing) {
    if (existing.id !== track.id) throw alreadyImported();
    return;
  }
  const head = await readSignature(track);
  const valid =
    track.type === mime.mp3
      ? head.toString("ascii", 0, 3) === "ID3" ||
        (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)
      : head.toString("ascii", 4, 8) === "ftyp";
  if (!valid) throw new HttpError(415, "请选择有效的 MP3 或 M4A 音频文件。");
  if (
    !(await saveState(stateKey, track.id, 0)) &&
    (await currentTrack())?.id !== track.id
  )
    throw alreadyImported();
}

function byteRange(range: string | null, size: number) {
  if (!range) return { start: 0, end: size - 1 };
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const end =
    match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start <= end ? { start, end } : null;
}

export async function streamSoundtrack(req: Request) {
  await requireMember();
  const track = await currentTrack();
  if (!track) throw new HttpError(404, "还没有导入完整配乐。");
  const range = req.headers.get("range");
  const selected = byteRange(range, track.size);
  const headers = new Headers({
    "Content-Type": track.type,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Cookie",
  });
  if (!selected) {
    headers.set("Content-Range", "bytes */" + track.size);
    return new Response(null, { status: 416, headers });
  }
  const { start, end } = selected;
  if (req.method === "GET" && !(await localPreview())) {
    // The private object serves the actual byte ranges directly, including tracks
    // larger than Vercel's single-response limit. Never publish a permanent URL.
    const signedPath = "object/sign/" + bucket + "/" + track.id;
    const signed = await storageRequest(signedPath, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expiresIn: 3600 }),
    });
    if (!signed.ok) throw new HttpError(503, "暂时无法读取配乐。");
    headers.set(
      "Location",
      signedStorageUrl((await signed.json()).signedURL, signedPath),
    );
    return new Response(null, { status: 307, headers });
  }
  headers.set("Content-Length", String(end - start + 1));
  if (range)
    headers.set(
      "Content-Range",
      "bytes " + start + "-" + end + "/" + track.size,
    );
  let body: ReadableStream<Uint8Array> | null = null;
  if (req.method === "GET") {
    const name = path.join(localDir(), track.id);
    await stat(name);
    body = Readable.toWeb(
      createReadStream(name, { start, end }),
    ) as ReadableStream<Uint8Array>;
  }
  return new Response(body, { status: range ? 206 : 200, headers });
}
