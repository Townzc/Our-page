"use client";

import { photoUrl } from "@/lib/photo-url";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  ImagePlus,
  Images,
  MapPin,
  MessageCircle,
  Send,
  Upload,
  X,
} from "lucide-react";
import type { AlbumData, Photo } from "@/lib/album-storage";
import "./album.css";

type Member = "a" | "b";
type Note = { id: string; author: Member; text: string; at: string };
type Responses = { likes: Member[]; comments: Note[] };
type Snapshot = { revision: number; value: Responses | null };
type TripAlbum = { id: string; title: string; description: string };
const albumUrl = (trip?: TripAlbum) =>
  "/api/album" + (trip ? "?trip=" + encodeURIComponent(trip.id) : "");
const blank: Responses = { likes: [], comments: [] };

function PhotoImage({
  photo,
  thumb = false,
  trip,
}: {
  photo: Photo;
  thumb?: boolean;
  trip?: TripAlbum;
}) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <span className="al-image-missing">
      <Camera size={26} />
      照片暂时无法载入
    </span>
  ) : (
    <img
      src={photoUrl(photo.id, thumb, trip)}
      alt={photo.title}
      loading={thumb ? "lazy" : "eager"}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

function PhotoNotes({
  photo,
  member,
}: {
  photo: Photo;
  member: Member | null;
}) {
  const [record, setRecord] = useState<Snapshot | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const key = photo.discussionKey ?? "photo:" + photo.id;
  const url = "/api/state?key=" + encodeURIComponent(key);
  const refresh = useCallback(
    async (signal: AbortSignal) => {
      try {
        const response = await fetch(url, { cache: "no-store", signal });
        if (!response.ok) throw Error();
        const result: Snapshot = await response.json();
        if (!signal.aborted) {
          setRecord((prev) =>
            !prev || result.revision >= prev.revision ? result : prev,
          );
          setError("");
        }
      } catch {
        if (!signal.aborted) setError("留言加载失败，请重试。");
      }
    },
    [url],
  );
  useEffect(() => {
    const controller = new AbortController();
    const run = () => {
      void refresh(controller.signal);
    };
    run();
    window.addEventListener("focus", run);
    return () => {
      controller.abort();
      window.removeEventListener("focus", run);
    };
  }, [refresh]);
  async function change(update: (current: Responses) => Responses) {
    if (!record || !member || busy) return false;
    setBusy(true);
    setError("");
    let next = record;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await fetch("/api/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            key,
            value: update(next.value ?? blank),
            revision: next.revision,
          }),
        });
        if (!res.ok && res.status !== 409) throw Error();
        next = (await res.json()) as Snapshot;
        setRecord(next);
        if (res.ok) return true;
      }
      setError("留言刚刚更新，请再试一次。");
    } catch {
      setError("未能保存，请重试。");
    } finally {
      setBusy(false);
    }
    return false;
  }
  const value = record?.value ?? blank;
  const liked = member ? value.likes.includes(member) : false;
  async function comment(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !member) return;
    const note: Note = {
      id: crypto.randomUUID(),
      author: member,
      text,
      at: new Date().toISOString(),
    };
    if (
      await change((current) => ({
        ...current,
        comments: current.comments.some((c) => c.id === note.id)
          ? current.comments
          : [...current.comments, note],
      }))
    )
      setDraft("");
  }
  return (
    <aside className="al-discussion">
      <span className="al-minor">
        <MapPin size={14} />
        {photo.group}
      </span>
      <h2>{photo.title}</h2>
      <button
        className={"al-like" + (liked ? " is-liked" : "")}
        aria-pressed={liked}
        disabled={!record || !member || busy}
        onClick={() =>
          member &&
          void change((current) => ({
            ...current,
            likes: liked
              ? current.likes.filter((m) => m !== member)
              : [...new Set([...current.likes, member])],
          }))
        }
      >
        <Heart size={16} fill={liked ? "currentColor" : "none"} />
        喜欢{value.likes.length > 0 && <b>{value.likes.length}</b>}
      </button>
      <div className="al-line"></div>
      <h3>
        <MessageCircle size={16} />
        照片留言 <small>{value.comments.length}</small>
      </h3>
      <div className="al-comments" aria-live="polite">
        {record && !value.comments.length && (
          <p className="al-muted">这张照片让你想起了什么？</p>
        )}
        {value.comments.map((c) => (
          <article key={c.id}>
            <header>
              <b>{c.author === member ? "我" : "对方"}</b>
              <time dateTime={c.at}>
                {new Date(c.at).toLocaleDateString("zh-CN", {
                  month: "long",
                  day: "numeric",
                })}
              </time>
            </header>
            <p>{c.text}</p>
          </article>
        ))}
      </div>
      <form className="al-compose" onSubmit={comment}>
        <label className="al-vh" htmlFor="al-note">
          写下留言
        </label>
        <textarea
          id="al-note"
          placeholder="写下留言…"
          maxLength={500}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          aria-label="发表留言"
          title="发表留言"
          disabled={!record || !member || !draft.trim() || busy}
        >
          <Send size={16} />
        </button>
      </form>
      {error && (
        <p className="al-error" role="alert">
          {error}{" "}
          {!record && (
            <button onClick={() => void refresh(new AbortController().signal)}>
              重新载入
            </button>
          )}
        </p>
      )}
    </aside>
  );
}

async function prepareUpload(file: File) {
  if (file.size > 40 * 1024 * 1024)
    throw new Error("请选择小于 40 MB 的照片。");
  const source = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = source;
    await picture.decode().catch(() => {
      throw new Error("无法打开这张照片，请选择 JPEG、PNG 或 WebP。");
    });
    const ratio = Math.min(
      1,
      2048 / Math.max(picture.naturalWidth, picture.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(picture.naturalHeight * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw Error("当前浏览器无法处理照片。");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error("处理照片失败。"))),
        "image/jpeg",
        0.88,
      ),
    );
  } finally {
    URL.revokeObjectURL(source);
  }
}

function UploadPhoto({
  groups,
  defaultGroup,
  onDone,
  onCancel,
  trip,
}: {
  trip?: TripAlbum;
  groups: string[];
  defaultGroup: string;
  onDone: (photo: Photo) => void;
  onCancel: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [group, setGroup] = useState(groups[0] || defaultGroup);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      const body = await prepareUpload(file);
      const response = await fetch(albumUrl(trip), {
        method: "POST",
        body,
        headers: {
          "Content-Type": "image/jpeg",
          "x-photo-title": encodeURIComponent(title.trim()),
          "x-photo-group": encodeURIComponent(group.trim()),
        },
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "保存照片失败。");
      onDone(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "未能保存照片。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="al-upload" onSubmit={save}>
      <h2>
        <ImagePlus size={21} />
        添加照片
      </h2>
      <label className="al-picker">
        <Upload size={21} />
        {file?.name || "选择 JPEG、PNG 或 WebP 照片"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>
      <label>
        照片标题
        <input
          maxLength={80}
          required
          value={title}
          placeholder="记住这一刻"
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        相册分组
        <input
          list="al-groups"
          value={group}
          required
          maxLength={32}
          onChange={(e) => setGroup(e.target.value)}
        />
        <datalist id="al-groups">
          {groups.map((name) => (
            <option value={name} key={name} />
          ))}
        </datalist>
      </label>
      <div className="al-upload-actions">
        <button
          type="button"
          className="al-outline"
          disabled={busy}
          onClick={onCancel}
        >
          取消
        </button>
        <button
          className="al-solid"
          disabled={busy || !file || !title.trim() || !group.trim()}
        >
          <Check size={15} />
          {busy ? "保存中…" : "保存照片"}
        </button>
      </div>
      {error && (
        <p role="alert" className="al-error">
          {error}
        </p>
      )}
    </form>
  );
}

export default function Album({
  onClose,
  tripAlbum,
  initialPhotoId,
  initialGroup,
  dateCity,
}: {
  onClose: () => void;
  tripAlbum?: TripAlbum;
  initialPhotoId?: string;
  initialGroup?: string;
  dateCity?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<AlbumData | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [requestedGroup, setGroup] = useState(initialGroup ?? "");
  const [selected, setSelected] = useState<string | null>(
    initialPhotoId ?? null,
  );
  const [upload, setUpload] = useState(false);
  const [success, setSuccess] = useState("");
  const back = useRef<HTMLButtonElement>(null);
  const galleryScroll = useRef(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      dialog?.close();
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const opts = { cache: "no-store" as const, signal: controller.signal };
    Promise.all([fetch(albumUrl(tripAlbum), opts), fetch("/api/session", opts)])
      .then(async ([a, s]) => {
        if (!a.ok || !s.ok) throw Error("相册暂时无法打开，请重试。");
        const [album, session] = await Promise.all([a.json(), s.json()]);
        if (!controller.signal.aborted) {
          setData(
            tripAlbum
              ? {
                  ...album,
                  title: tripAlbum.title,
                  description: tripAlbum.description,
                }
              : album,
          );
          setMember(session.member);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [version, tripAlbum?.id, tripAlbum?.title, tripAlbum?.description]);
  const photos = data?.photos ?? [];
  const groups = [...new Set(photos.map((p) => p.group))];
  const group = groups.includes(requestedGroup) ? requestedGroup : "";
  const visible = group ? photos.filter((p) => p.group === group) : photos;
  const index = visible.findIndex((p) => p.id === selected);
  const active = visible[index];
  const viewing = Boolean(active);
  useLayoutEffect(() => {
    if (viewing && ref.current) {
      ref.current.scrollTop = 0;
      back.current?.focus();
    }
  }, [viewing]);
  function move(offset: number) {
    if (active)
      setSelected(
        visible[(index + offset + visible.length) % visible.length].id,
      );
  }
  function leavePhoto() {
    const id = selected;
    setSelected(null);
    requestAnimationFrame(() => {
      const card = ref.current?.querySelector<HTMLButtonElement>(
        '[data-photo-id="' + CSS.escape(id ?? "") + '"]',
      );
      (card ?? back.current)?.focus({ preventScroll: true });
      if (ref.current) ref.current.scrollTop = galleryScroll.current;
    });
  }
  function closeAlbum() {
    ref.current?.close();
    onClose();
  }
  const cover = visible.find((p) => p.id === data?.cover) ?? visible[0];
  return (
    <dialog
      className={dateCity ? "al-dialog al-date" : "al-dialog"}
      ref={ref}
      aria-label={dateCity ? "约会相册" : "旅行相册"}
      onCancel={(e) => {
        e.preventDefault();
        if (active) leavePhoto();
        else if (upload) setUpload(false);
        else closeAlbum();
      }}
      onKeyDown={(e) => {
        if (!active || /INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName))
          return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          move(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <div className="al-shell">
        <header className="al-top">
          <button
            ref={back}
            onClick={
              active ? leavePhoto : upload ? () => setUpload(false) : closeAlbum
            }
            className="al-back"
          >
            <ArrowLeft size={17} />
            {active || upload
              ? "返回相册"
              : dateCity && !initialPhotoId
                ? "返回约会列表"
                : "返回足迹"}
          </button>
          <span className="al-wordmark">
            <Images size={16} />
            {dateCity ? dateCity + "约会" : "旅行相册"}
          </span>
          <button
            onClick={closeAlbum}
            className="al-icon"
            aria-label="关闭相册"
          >
            <X size={19} />
          </button>
        </header>
        {active ? (
          <div className="al-lightbox">
            <div
              className="al-stage"
              onTouchStart={(e) => {
                touch.current = {
                  x: e.touches[0].clientX,
                  y: e.touches[0].clientY,
                };
              }}
              onTouchEnd={(e) => {
                if (!touch.current) return;
                const dx = e.changedTouches[0].clientX - touch.current.x;
                if (
                  Math.abs(dx) > 55 &&
                  Math.abs(dx) >
                    Math.abs(e.changedTouches[0].clientY - touch.current.y) *
                      1.5
                )
                  move(dx > 0 ? -1 : 1);
                touch.current = null;
              }}
            >
              <PhotoImage trip={tripAlbum} key={active.id} photo={active} />
              <div className="al-pages">
                <button
                  className="al-icon"
                  onClick={() => move(-1)}
                  aria-label="上一张照片"
                  disabled={visible.length < 2}
                >
                  <ChevronLeft size={18} />
                </button>
                <span aria-live="polite" aria-atomic="true">
                  <span className="al-vh">{active.title}，第 </span>
                  {index + 1} / {visible.length}
                </span>
                <button
                  className="al-icon"
                  onClick={() => move(1)}
                  aria-label="下一张照片"
                  disabled={visible.length < 2}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
            <PhotoNotes key={active.id} photo={active} member={member} />
          </div>
        ) : upload ? (
          <UploadPhoto
            defaultGroup={dateCity ? "约会随拍" : "旅行随拍"}
            trip={tripAlbum}
            groups={
              group
                ? [group, ...groups.filter((name) => name !== group)]
                : groups
            }
            onCancel={() => setUpload(false)}
            onDone={(photo) => {
              setData(
                (d) =>
                  d && {
                    ...d,
                    cover: d.cover || photo.id,
                    photos: [...d.photos, photo],
                  },
              );
              setGroup(photo.group);
              setUpload(false);
              setSuccess("照片已加入相册。");
              window.dispatchEvent(new Event("our-atlas-album-updated"));
            }}
          />
        ) : !data ? (
          <div className="al-empty" role="status">
            <Images size={30} />
            {error || "正在打开相册…"}
            {error && (
              <button
                className="al-outline"
                onClick={() => {
                  setError("");
                  setVersion((v) => v + 1);
                }}
              >
                重新载入
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="al-banner">
              {cover && (
                <PhotoImage trip={tripAlbum} key={cover.id} photo={cover} />
              )}
              <div className="al-place">
                <div className="al-minor">
                  <MapPin size={14} />
                  {group && group + " · "}
                  {visible.length} 张照片
                </div>
                <h1>{data.title}</h1>
                {data.description && <p>{data.description}</p>}
              </div>
            </div>
            <div className="al-filters">
              <nav aria-label="照片分组">
                {["", ...groups].map((name) => (
                  <button
                    aria-pressed={name === group}
                    key={name}
                    onClick={() => {
                      setGroup(name);
                      setSuccess("");
                    }}
                  >
                    {name || "全部照片"}
                  </button>
                ))}
              </nav>
              {data.canUpload && (
                <button
                  className="al-outline"
                  onClick={() => {
                    setUpload(true);
                    setSuccess("");
                  }}
                >
                  <ImagePlus size={16} />
                  添加照片
                </button>
              )}
            </div>
            <p role="status" className="al-vh">
              {group || "全部照片"}，共 {visible.length} 张。
            </p>
            {success && (
              <p role="status" className="al-success">
                {success}
              </p>
            )}
            <div className="al-grid">
              {visible.map((photo) => (
                <button
                  className="al-card"
                  key={photo.id}
                  data-photo-id={photo.id}
                  aria-label={"查看" + photo.title + "，" + photo.group}
                  onClick={() => {
                    galleryScroll.current = ref.current?.scrollTop ?? 0;
                    setSelected(photo.id);
                  }}
                >
                  <div className="al-thumb">
                    <PhotoImage trip={tripAlbum} photo={photo} thumb />
                  </div>
                  <div className="al-caption">
                    <span>
                      <small>{photo.group}</small>
                      <strong>{photo.title}</strong>
                    </span>
                    <ArrowUpRight size={18} />
                  </div>
                </button>
              ))}
            </div>
            {!photos.length && (
              <div className="al-empty">
                <Camera size={28} />
                {dateCity
                  ? "添加这次约会的第一张照片。"
                  : "从第一张旅行照片开始。"}
              </div>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
