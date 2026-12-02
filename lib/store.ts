import { DatabaseSync } from "node:sqlite";
import { chmodSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { localPreview, type Member } from "./local";
import { HttpError } from "./private-api";

export type SharedValue = { value: unknown; revision: number };
type SavedValue = { value: string; revision: number };
export type LetterInput = {
  id: string;
  title: string;
  body: string;
  image: string | null;
  voice: string | null;
  sealed: boolean;
  opensAt: string;
  revision: number;
};
type LetterHead = {
  id: string;
  author: Member;
  title: string;
  opens_at: string;
  sealed: boolean | number;
  revision: number;
  can_open: boolean | number;
  released: boolean | number;
};
let db: DatabaseSync | undefined;

function disk() {
  if (db) return db;
  const dir =
    process.env.OUR_PAGE_DATA_DIR ||
    path.join(homedir(), ".local", "share", "our-page");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const filename = path.join(dir, "our-page.sqlite");
  const opened = new DatabaseSync(filename);
  chmodSync(filename, 0o600);
  opened.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS shared_state (key TEXT PRIMARY KEY, value TEXT NOT NULL, revision INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS letters (
      id TEXT PRIMARY KEY, author TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
      image TEXT, sealed INTEGER NOT NULL, opens_at TEXT NOT NULL, revision INTEGER NOT NULL
    );
  `);
  opened.exec("BEGIN IMMEDIATE");
  try {
    const columns = opened.prepare("PRAGMA table_info(letters)").all();
    if (!columns.some((column) => column.name === "voice"))
      opened.exec("ALTER TABLE letters ADD COLUMN voice TEXT");
    if (!columns.some((column) => column.name === "cues"))
      opened.exec("ALTER TABLE letters ADD COLUMN cues TEXT");
    opened.exec("COMMIT");
  } catch (error) {
    opened.exec("ROLLBACK");
    opened.close();
    throw error;
  }
  db = opened;
  return opened;
}

async function rpc<T>(
  name: string,
  params: Record<string, unknown>,
): Promise<T> {
  const key = process.env.SUPABASE_SECRET_KEY!;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: key,
  };
  if (!key.startsWith("sb_secret_")) headers.Authorization = "Bearer " + key;
  const res = await fetch(
    new URL("/rest/v1/rpc/our_" + name, process.env.SUPABASE_URL),
    {
      method: "POST",
      cache: "no-store",
      headers,
      body: JSON.stringify(params),
    },
  );
  if (!res.ok)
    throw new HttpError(503, "云端数据服务尚未就绪，请核对数据库设置。");
  return res.json();
}

const emptyState: SharedValue = { value: null, revision: 0 };
export async function getState(key: string): Promise<SharedValue> {
  if (!(await localPreview()))
    return (
      (await rpc<SharedValue | null>("read_state", { p_key: key })) ??
      emptyState
    );
  const row = disk()
    .prepare("SELECT value, revision FROM shared_state WHERE key=?")
    .get(key) as SavedValue | undefined;
  return row
    ? { value: JSON.parse(row.value), revision: row.revision }
    : emptyState;
}

export async function saveState(
  key: string,
  value: unknown,
  revision: number,
): Promise<boolean> {
  if (!(await localPreview()))
    return rpc<boolean>("save_state", {
      p_key: key,
      p_value: value,
      p_revision: revision,
    });
  const serialized = JSON.stringify(value);
  const db = disk();
  const result =
    revision === 0
      ? db
          .prepare(
            "INSERT INTO shared_state (key,value,revision) VALUES(?,?,1) ON CONFLICT(key) DO NOTHING",
          )
          .run(key, serialized)
      : db
          .prepare(
            "UPDATE shared_state SET value=?, revision=revision+1 WHERE key=? AND revision=?",
          )
          .run(serialized, key, revision);
  return result.changes === 1;
}

export async function listLetters(member: Member) {
  const entries = (await localPreview())
    ? (disk()
        .prepare(
          `
    SELECT id, author, title, opens_at, sealed, revision,
      (author = ? OR opens_at <= strftime('%Y-%m-%dT%H:%M:%fZ','now')) AS can_open,
      (sealed = 1 AND opens_at <= strftime('%Y-%m-%dT%H:%M:%fZ','now')) AS released
    FROM letters WHERE author = ? OR sealed = 1 ORDER BY opens_at DESC
  `,
        )
        .all(member, member) as LetterHead[])
    : await rpc<LetterHead[]>("list_letters", { p_member: member });
  return entries.map((row) => ({
    id: row.id,
    mine: row.author === member,
    title: row.title,
    opensAt: row.opens_at,
    sealed: Boolean(row.sealed),
    canOpen: Boolean(row.can_open),
    released: Boolean(row.released),
    revision: row.revision,
  }));
}

export async function openLetter(member: Member, id: string) {
  type Content = { body: string; image: string | null; voice: string | null };
  if (await localPreview()) {
    const row = disk()
      .prepare(`
        SELECT body, image, voice, cues FROM letters WHERE id = ? AND
          (author = ? OR (sealed = 1 AND opens_at <= strftime('%Y-%m-%dT%H:%M:%fZ','now')))
      `)
      .get(id, member) as (Content & { cues: string | null }) | undefined;
    if (!row) throw new HttpError(404, "这封信还不能打开。");
    return { ...row, cues: row.cues ? JSON.parse(row.cues) : undefined };
  }
  const row = await rpc<Content & { cues: { at: number; offset: number }[] | null } | null>(
    "open_letter", { p_member: member, p_id: id },
  );
  if (!row) throw new HttpError(404, "这封信还不能打开。");
  return row;
}

export async function saveLetter(member: Member, letter: LetterInput) {
  let ok: boolean;
  if (await localPreview()) {
    const db = disk();
    const fields = [
      letter.title,
      letter.body,
      letter.image,
      letter.voice,
      Number(letter.sealed),
      letter.opensAt,
    ] as const;
    const result =
      letter.revision === 0
        ? db
            .prepare(
              `INSERT INTO letters (id,author,title,body,image,voice,sealed,opens_at,revision)
          VALUES (?,?,?,?,?,?,?,?,1) ON CONFLICT(id) DO NOTHING`,
            )
            .run(letter.id, member, ...fields)
        : db
            .prepare(
              `UPDATE letters SET title=?,body=?,image=?,voice=?,sealed=?,opens_at=?,
              cues=CASE WHEN body=? AND voice IS ? THEN cues END, revision=revision+1
          WHERE id=? AND author=? AND revision=? AND sealed=0`,
            )
            .run(...fields, letter.body, letter.voice, letter.id, member, letter.revision);
    ok = result.changes === 1;
  } else {
    ok = await rpc<boolean>("save_letter", {
      p_member: member,
      p_id: letter.id,
      p_title: letter.title,
      p_body: letter.body,
      p_image: letter.image,
      p_voice: letter.voice,
      p_sealed: letter.sealed,
      p_opens_at: letter.opensAt,
      p_revision: letter.revision,
    });
  }
  if (!ok) throw new HttpError(409, "这封信已有新版本，请重新打开。");
}
