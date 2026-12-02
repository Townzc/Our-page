"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Feather,
  ImagePlus,
  LockKeyhole,
  Mail,
  MailOpen,
  PenLine,
  X,
} from "lucide-react";
import { VoiceComposer } from "./LetterVoice";
import LetterReader, { type ReaderLetter } from "./LetterReader";
import "./letters.css";

type Head = {
  id: string;
  mine: boolean;
  title: string;
  opensAt: string;
  sealed: boolean;
  canOpen: boolean;
  released: boolean;
  revision: number;
};
type Content = Omit<ReaderLetter, "title">;
type Draft = Content & {
  id: string;
  title: string;
  time: string;
  revision: number;
};

function localInput(value: Date) {
  return new Date(value.getTime() - value.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
const dateLabel = (value: string) =>
  new Date(value).toLocaleString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...options, cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "暂时无法读取信箱。");
  return data;
}
const reason = (e: unknown) =>
  e instanceof Error ? e.message : "暂时无法连接，请再试一次。";

export default function Letters() {
  const [entries, setEntries] = useState<Head[]>([]);
  const [tab, setTab] = useState<"in" | "out">("in");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [opened, setOpened] = useState<ReaderLetter | null>(null);
  const contentRequest = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [zone, setZone] = useState("");
  const refresh = useCallback(async () => {
    const data = await request<{ letters: Head[] }>("/api/letters");
    setEntries(data.letters);
  }, []);
  useEffect(() => {
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const update = () => {
      void refresh()
        .catch((e) => setError(reason(e)))
        .finally(() => setLoading(false));
    };
    update();
    const timer = window.setInterval(update, 15000);
    window.addEventListener("focus", update);
    return () => {
      contentRequest.current?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, [refresh]);

  function compose() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    setDraft({
      id: crypto.randomUUID(),
      title: "",
      body: "",
      image: null,
      voice: null,
      time: localInput(tomorrow),
      revision: 0,
    });
    setOpened(null);
    setNotice("");
    setError("");
  }
  function closeReader() {
    contentRequest.current?.abort();
    contentRequest.current = null;
    setBusy(false);
    setOpened(null);
  }
  async function open(entry: Head, preview = false) {
    if (!entry.canOpen) return;
    contentRequest.current?.abort();
    const controller = new AbortController();
    contentRequest.current = controller;
    const editing = entry.mine && !entry.sealed && !preview;
    if (!editing)
      setOpened({ title: entry.title, body: "", voice: null, image: null });
    setError("");
    setBusy(true);
    try {
      const content = await request<Content>("/api/letters/" + entry.id, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (editing) {
        setDraft({
          ...content,
          id: entry.id,
          title: entry.title,
          time: localInput(new Date(entry.opensAt)),
          revision: entry.revision,
        });
      } else setOpened({ title: entry.title, ...content });
    } catch (e) {
      if (controller.signal.aborted) return;
      setOpened(null);
      setError(reason(e));
    } finally {
      if (contentRequest.current === controller) {
        contentRequest.current = null;
        setBusy(false);
      }
    }
  }
  async function save(sealed: boolean) {
    if (!draft) return;
    if (!draft.title.trim()) {
      setError("请在信封上写一个标题。");
      return;
    }
    const when = new Date(draft.time);
    if (!Number.isFinite(when.getTime()) || localInput(when) !== draft.time) {
      setError("请选择有效的本地日期和时间。");
      return;
    }
    if (sealed && !draft.body.trim() && !draft.image && !draft.voice) {
      setError("请写下几句话，或附上照片、语音。");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await request("/api/letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: draft.id,
          revision: draft.revision,
          title: draft.title,
          body: draft.body,
          image: draft.image,
          voice: draft.voice,
          opensAt: when.toISOString(),
          sealed,
        }),
      });
      setDraft(null);
      setTab("out");
      setNotice(sealed ? "信已封好。" : "草稿已保存。");
      await refresh();
    } catch (e) {
      setError(reason(e));
    } finally {
      setBusy(false);
    }
  }
  async function attach(file: File | undefined) {
    if (!file) return;
    if (
      !["image/png", "image/jpeg"].includes(file.type) ||
      file.size > 1024 * 1024
    ) {
      setError("请选择 1 MB 以内的 JPG 或 PNG 照片。");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(Error("照片读取失败。"));
        reader.readAsDataURL(file);
      });
      setDraft((current) => (current ? { ...current, image } : null));
    } catch (e) {
      setError(reason(e));
    } finally {
      setBusy(false);
    }
  }

  const visible = entries.filter((entry) =>
    tab === "out" ? entry.mine : !entry.mine,
  );
  return (
    <section className="letter-page" aria-label="私密信箱">
      <header className="letter-heading">
        <div>
          <p className="letter-kicker">CORRESPONDENCE</p>
          <h2>私密信箱</h2>
          <p>把此刻的话，寄给某一天的你。</p>
        </div>
        {!draft && !opened && (
          <button className="letter-button" onClick={compose}>
            <PenLine size={16} /> 写一封信
          </button>
        )}
      </header>
      {error && (
        <p className="letter-alert" role="alert">
          {error}
        </p>
      )}
      {notice && !draft && !opened && (
        <p className="letter-notice" role="status">
          {notice}
        </p>
      )}
      {draft ? (
        <div className="letter-composer">
          <div className="letter-form-top">
            <Feather size={23} />
            <span>给亲爱的你</span>
            <button
              type="button"
              className="letter-ghost letter-editor-preview"
              disabled={
                busy || (!draft.body.trim() && !draft.image && !draft.voice)
              }
              onClick={(event) => {
                event.currentTarget
                  .closest(".letter-composer")
                  ?.querySelector("audio")
                  ?.pause();
                setOpened(draft);
              }}
            >
              <MailOpen size={15} /> 预览拆信
            </button>
          </div>
          <label>
            信封题字
            <input
              maxLength={100}
              value={draft.title}
              placeholder="给生日那天的你"
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label>
            信的内容
            <textarea
              maxLength={20000}
              rows={7}
              value={draft.body}
              placeholder="见字如面，"
              onChange={(e) =>
                setDraft({ ...draft, body: e.target.value, cues: undefined })
              }
            />
          </label>
          {draft.image ? (
            <div className="letter-attached">
              <img src={draft.image} alt="信里的照片" />
              <button
                type="button"
                onClick={() => setDraft({ ...draft, image: null })}
                aria-label="移除照片"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <label className="letter-upload">
              <ImagePlus size={16} /> 附一张照片 <small>JPG / PNG · 1 MB</small>
              <input
                type="file"
                accept="image/jpeg,image/png"
                disabled={busy}
                onChange={(e) => void attach(e.target.files?.[0])}
              />
            </label>
          )}
          <VoiceComposer
            voice={draft.voice}
            busy={busy}
            onBusy={setBusy}
            onError={setError}
            onVoice={(voice) =>
              setDraft((current) =>
                current ? { ...current, voice, cues: undefined } : null,
              )
            }
          />
          <label>
            开启时间 <small>{zone}</small>
            <input
              type="datetime-local"
              value={draft.time}
              onChange={(e) => setDraft({ ...draft, time: e.target.value })}
            />
          </label>
          <p className="letter-hint">
            封存后无法修改。对方会先看到题字，到点即可拆信。
          </p>
          <div className="letter-actions">
            <button
              className="letter-quiet"
              disabled={busy}
              onClick={() => {
                if (window.confirm("放弃本次改动，返回信箱？")) {
                  setDraft(null);
                  setError("");
                }
              }}
            >
              返回
            </button>
            <button
              className="letter-ghost"
              disabled={busy}
              onClick={() => void save(false)}
            >
              存草稿
            </button>
            <button
              className="letter-button"
              disabled={busy}
              onClick={() => void save(true)}
            >
              <Mail size={15} /> 封存此信
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="letter-tabs" aria-label="信件分类">
            <button
              aria-pressed={tab === "in"}
              onClick={() => {
                setTab("in");
                setNotice("");
              }}
            >
              写给我的
            </button>
            <button
              aria-pressed={tab === "out"}
              onClick={() => {
                setTab("out");
                setNotice("");
              }}
            >
              我写的
            </button>
          </div>
          {loading ? (
            <p className="letter-hint">正在打开信箱…</p>
          ) : visible.length ? (
            <div className="letter-grid">
              {visible.map((entry) => (
                <article key={entry.id} className="letter-envelope">
                  <div className="letter-stamp">
                    {entry.canOpen ? (
                      <MailOpen size={24} />
                    ) : (
                      <LockKeyhole size={22} />
                    )}
                  </div>
                  <small>
                    {!entry.sealed
                      ? "草稿"
                      : entry.released
                        ? "已到开启时间"
                        : "封存中"}
                  </small>
                  <h3>{entry.title}</h3>
                  <p>{dateLabel(entry.opensAt)} 开启</p>
                  <div className="letter-envelope-actions">
                    <button
                      className="letter-ghost"
                      disabled={!entry.canOpen || busy}
                      onClick={() => void open(entry)}
                    >
                      {!entry.canOpen
                        ? "等待开启"
                        : !entry.sealed
                          ? "接着写"
                          : "开启信封"}
                    </button>
                    {entry.mine && !entry.sealed && (
                      <button
                        type="button"
                        className="letter-ghost"
                        disabled={busy}
                        onClick={() => void open(entry, true)}
                      >
                        <MailOpen size={15} /> 预览拆信
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="letter-empty">
              <Mail size={36} strokeWidth={1.1} />
              <h3>{tab === "in" ? "还没有收到信" : "第一张信纸，等你落笔"}</h3>
              <p>
                {tab === "in"
                  ? "对方封存的信，会在这里等你。"
                  : "写好的信和草稿都会收在这里。"}
              </p>
            </div>
          )}
        </>
      )}
      {opened && (
        <LetterReader letter={opened} pending={busy} onClose={closeReader} />
      )}
    </section>
  );
}
