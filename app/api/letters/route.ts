import {
  handle,
  HttpError,
  json,
  readJson,
  requireMember,
} from "../../../lib/private-api";
import { audioMime, voiceByteLimit } from "../../../lib/voice";
import { listLetters, saveLetter } from "../../../lib/store";

export const dynamic = "force-dynamic";
export const GET = () =>
  handle(async () =>
    json({ letters: await listLetters(await requireMember()) }),
  );

function validImage(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" && value.length < 1_500_000) {
    const match = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      value,
    );
    if (match) {
      const bytes = Buffer.from(match[2], "base64");
      const isImage =
        match[1] === "jpeg"
          ? bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
          : bytes
              .subarray(0, 8)
              .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      if (isImage && bytes.byteLength <= 1024 * 1024) return value;
    }
  }
  throw new HttpError(400, "附件支持 1 MB 以内的 JPG 或 PNG 照片。");
}

function validVoice(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string" && value.length < 2_800_000) {
    const match =
      /^data:(audio\/[a-z0-9]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (match && audioMime(match[1]) === match[1]) {
      const bytes = Buffer.from(match[2], "base64");
      const header = bytes.subarray(0, 12);
      const signature = {
        "audio/webm": header
          .subarray(0, 4)
          .equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])),
        "audio/ogg": header.toString("ascii", 0, 4) === "OggS",
        "audio/wav":
          header.toString("ascii", 0, 4) === "RIFF" &&
          header.toString("ascii", 8, 12) === "WAVE",
        "audio/mp4": header.toString("ascii", 4, 8) === "ftyp",
        "audio/mpeg":
          header.toString("ascii", 0, 3) === "ID3" ||
          (header[0] === 255 && (header[1] & 224) === 224),
      } as Record<string, boolean>;
      if (signature[match[1]] && bytes.length <= voiceByteLimit) return value;
    }
  }
  throw new HttpError(
    400,
    "请选择 2 MB 以内的 MP3、M4A、WAV、Ogg 或 WebM 音频。",
  );
}

export const POST = (req: Request) =>
  handle(async () => {
    const member = await requireMember();
    const data = await readJson(req, 4_400_000);
    if (
      typeof data.id !== "string" ||
      !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(data.id) ||
      typeof data.title !== "string" ||
      !data.title.trim() ||
      data.title.length > 100 ||
      typeof data.body !== "string" ||
      data.body.length > 20000 ||
      typeof data.sealed !== "boolean" ||
      !Number.isSafeInteger(data.revision) ||
      data.revision < 0 ||
      typeof data.opensAt !== "string" ||
      !Number.isFinite(Date.parse(data.opensAt))
    ) {
      throw new HttpError(400, "请填写信封题字和有效的开启时间。");
    }
    const image = validImage(data.image);
    const voice = validVoice(data.voice);
    if (data.sealed && !data.body.trim() && !image && !voice)
      throw new HttpError(400, "请写下几句话，或附上照片、语音。");
    await saveLetter(member, {
      id: data.id,
      title: data.title.trim(),
      body: data.body,
      image,
      voice,
      sealed: data.sealed,
      revision: data.revision,
      opensAt: new Date(data.opensAt).toISOString(),
    });
    return json({ id: data.id, revision: data.revision + 1 });
  });
