import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { HttpError } from "./private-api";

export type Photo = {
  id: string;
  discussionKey?: string;
  title: string;
  group: string;
  width: number;
  height: number;
};
export type AlbumData = {
  title: string;
  description: string;
  cover: string;
  photos: Photo[];
  canUpload: boolean;
};
type StoredPhoto = Photo & { asset: string };
type Manifest = Omit<AlbumData, "photos" | "canUpload"> & {
  photos: StoredPhoto[];
};
const empty: Manifest = {
  title: "旅行相册",
  description: "",
  cover: "",
  photos: [],
};
const uid = /^upload-[a-f0-9-]{36}$/;
const bucket = () => process.env.OUR_ATLAS_ALBUM_BUCKET || "our-atlas-album";
const root = () =>
  process.env.OUR_ATLAS_ALBUM_DIR ||
  path.join(homedir(), ".local/share/our-atlas/album");
const remote = () => Boolean(process.env.SUPABASE_URL || process.env.VERCEL);

async function storageRequest(endpoint: string, init: RequestInit = {}) {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!process.env.SUPABASE_URL || !key)
    throw new HttpError(503, "私有相册存储尚未配置。");
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  // Legacy service role keys are JWTs. New sb_secret keys use the apikey header.
  if (!key.startsWith("sb_secret_"))
    headers.set("Authorization", "Bearer " + key);
  return fetch(new URL("/storage/v1/" + endpoint, process.env.SUPABASE_URL), {
    ...init,
    headers,
    cache: "no-store",
  });
}

async function checkBucket() {
  if (!remote()) return;
  const result = await storageRequest("bucket/" + encodeURIComponent(bucket()));
  if (!result.ok || (await result.json()).public !== false) {
    throw new HttpError(503, "请先配置专用的私有相册存储桶。");
  }
}

async function getAsset(name: string): Promise<Buffer | null> {
  if (remote()) {
    const result = await storageRequest(
      "object/authenticated/" + encodeURIComponent(bucket()) + "/" + name,
    );
    if (result.ok) return Buffer.from(await result.arrayBuffer());
    const issue = await result.json().catch(() => ({}));
    if (
      result.status === 404 ||
      issue.statusCode === "404" ||
      issue.error === "not_found"
    )
      return null;
    throw new Error("Album read failed");
  }
  try {
    return await readFile(path.join(root(), name));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function putAsset(name: string, bytes: Uint8Array, contentType: string) {
  if (remote()) {
    const result = await storageRequest(
      "object/" + encodeURIComponent(bucket()) + "/" + name,
      {
        method: "POST",
        headers: { "Content-Type": contentType, "Cache-Control": "max-age=0" },
        body: new Uint8Array(bytes),
      },
    );
    if (!result.ok) throw new Error("Album write failed");
  } else {
    const target = path.join(root(), name);
    await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
    const tmp = target + "." + randomUUID() + ".tmp";
    await writeFile(tmp, bytes, { mode: 0o600, flag: "wx" });
    await rename(tmp, target);
  }
}

export function tripAlbumPrefix(trip: string) {
  if (trip === "primary") return "";
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(trip))
    throw new HttpError(400, "旅行编号无效。");
  return "trips/" + trip + "/";
}

export function albumPrefix(request: Request) {
  const trip = new URL(request.url).searchParams.get("trip");
  return trip === null ? "" : tripAlbumPrefix(trip);
}

async function listUploads(prefix: string) {
  if (!remote()) {
    try {
      return (await readdir(path.join(root(), prefix, "uploads"))).sort();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }
  const names: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const result = await storageRequest(
      "object/list/" + encodeURIComponent(bucket()),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prefix: prefix + "uploads",
          limit: 100,
          offset,
          sortBy: { column: "name", order: "asc" },
        }),
      },
    );
    if (!result.ok) throw new Error("Album listing failed");
    const rows = (await result.json()) as { name: string }[];
    names.push(...rows.map((row) => row.name));
    if (rows.length < 100) return names;
  }
}

async function manifest(prefix: string): Promise<Manifest> {
  const value = await getAsset(prefix + "manifest.json");
  return value ? (JSON.parse(value.toString("utf8")) as Manifest) : empty;
}

function publicPhoto(photo: StoredPhoto, prefix: string): Photo {
  const { id, title, group, width, height } = photo;
  const metadata = { id, title, group, width, height };
  // Imported IDs are local to their album. Existing primary IDs and unique
  // uploaded UUIDs keep their saved discussion threads.
  if (!prefix || uid.test(id)) return metadata;
  const digest = createHash("sha256")
    .update(prefix + id)
    .digest("hex");
  return { ...metadata, discussionKey: "photo.trip:" + digest };
}

export async function readAlbum(prefix = ""): Promise<AlbumData> {
  await checkBucket();
  const [base, names] = await Promise.all([
    manifest(prefix),
    listUploads(prefix),
  ]);
  const extra = await Promise.all(
    names
      .filter((n) => n.endsWith(".json") && uid.test(n.slice(0, -5)))
      .map(
        async (n) =>
          JSON.parse(
            (await getAsset(prefix + "uploads/" + n))!.toString("utf8"),
          ) as StoredPhoto,
      ),
  );
  const photos = [...base.photos, ...extra].map((photo) =>
    publicPhoto(photo, prefix),
  );
  return {
    title: base.title,
    description: base.description,
    cover: base.cover || photos[0]?.id || "",
    photos,
    canUpload: true,
  };
}

export async function photoBytes(
  prefix: string,
  id: string,
  thumbnail: boolean,
): Promise<Buffer | null> {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return null;
  await checkBucket();
  let photo: StoredPhoto | undefined;
  if (uid.test(id)) {
    const meta = await getAsset(prefix + "uploads/" + id + ".json");
    if (meta) photo = JSON.parse(meta.toString("utf8")) as StoredPhoto;
  } else {
    const base = await manifest(prefix);
    const displayId = id === "cover" ? base.cover : id;
    photo = base.photos.find((p) => p.id === displayId);
    if (id === "cover" && !photo) {
      const first = (await listUploads(prefix)).find(
        (n) => n.endsWith(".json") && uid.test(n.slice(0, -5)),
      );
      if (first) return photoBytes(prefix, first.slice(0, -5), thumbnail);
    }
  }
  if (!photo || !/^(?:[a-f0-9]{64}|upload-[a-f0-9-]{36})$/.test(photo.asset))
    return null;
  return getAsset(prefix + photo.asset + (thumbnail ? "-thumb.jpg" : ".jpg"));
}

export async function storeUpload(
  prefix: string,
  full: Buffer,
  thumb: Buffer,
  info: Omit<Photo, "id">,
) {
  await checkBucket();
  const id = "upload-" + randomUUID();
  const photo: StoredPhoto = { ...info, id, asset: id };
  await Promise.all([
    putAsset(prefix + id + ".jpg", full, "image/jpeg"),
    putAsset(prefix + id + "-thumb.jpg", thumb, "image/jpeg"),
  ]);
  // Only the final metadata file makes a fully written pair visible to readers.
  await putAsset(
    prefix + "uploads/" + id + ".json",
    Buffer.from(JSON.stringify(photo)),
    "application/json",
  );
  return publicPhoto(photo, prefix);
}
