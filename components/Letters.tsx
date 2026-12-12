"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Feather,
  Heart,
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
  const [unfinished, setUnfinished] = useState<Record<string, Draft>>({});
  const [opened, setOpened] = useState<ReaderLetter | null>(null);
  const contentRequest = useRef<AbortController | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [zone, setZone] = useState("");
  const composing = draft !== null;
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [composing]);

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

  function returnToMailbox() {
    if (
      draft &&
      (draft.title.trim() || draft.body.trim() || draft.voice || draft.image || draft.revision)
    ) {
      // Unsaved edits stay in this tab, never on a shared device's local storage.
      setUnfinished({ ...unfinished, [draft.revision ? draft.id : "new"]: draft });
      setNotice("已暂存本页，离开信箱前记得存草稿。");
    }
    setDraft(null);
    setError("");
  }
  function compose() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    setDraft(unfinished.new ?? {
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
    setNotice("");
    if (entry.mine && !entry.sealed && unfinished[entry.id]) {
      if (preview) setOpened(unfinished[entry.id]);
      else setDraft(unfinished[entry.id]);
      setError("");
      return;
    }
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
  function forgetEdits(current: Draft) {
    const rest = { ...unfinished };
    delete rest[current.revision ? current.id : "new"];
    setUnfinished(rest);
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
      forgetEdits(draft);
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
          <h1>私密信箱</h1>
          <p>把此刻的话，寄给某一天的你。</p>
        </div>
        {draft ? (
          <button className="letter-quiet" disabled={busy} onClick={returnToMailbox}>
            <ArrowLeft size={15} aria-hidden="true" /> 回信箱
          </button>
        ) : (
          <button className="letter-button" disabled={busy} onClick={compose}>
            <PenLine size={16} aria-hidden="true" /> {unfinished.new ? "继续写" : "写信"}
          </button>
        )}
      </header>
      {error && (
        <p className="letter-alert" role="alert">
          {error}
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
                  forgetEdits(draft);
                  setDraft(null);
                  setError("");
                }
              }}
            >
              放弃修改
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
          {notice && <p className="letter-notice" role="status">{notice}</p>}
          {loading ? (
            <p className="letter-hint">正在打开信箱…</p>
          ) : visible.length ? (
            <div className="letter-grid">
              {visible.map((entry) => (
                <article key={entry.id} className="letter-envelope">
                  <div className="letter-fold" aria-hidden="true" />
                  <div className="letter-stamp" aria-hidden="true">
                    {!entry.sealed ? (
                      <Feather size={17} />
                    ) : entry.canOpen ? (
                      <Heart size={18} />
                    ) : (
                      <LockKeyhole size={17} />
                    )}
                  </div>
                  <h3 title={entry.title}>{entry.title}</h3>
                  <p className="letter-delivery">
                    <time dateTime={entry.opensAt}>{dateLabel(entry.opensAt)}</time>
                    {entry.sealed ? (entry.released ? "" : " 开启") : " · 草稿"}
                  </p>
                  <div className="letter-envelope-actions">
                    <button
                      className="letter-open"
                      disabled={!entry.canOpen || busy}
                      onClick={() => void open(entry)}
                    >
                      {!entry.canOpen
                        ? "等待开启"
                        : !entry.sealed
                          ? "接着写"
                          : "开启信封"}
                      {entry.canOpen && <ArrowRight size={15} aria-hidden="true" />}
                    </button>
                    {entry.mine && !entry.sealed && (
                      <button
                        type="button"
                        className="letter-draft-preview"
                        disabled={busy}
                        onClick={() => void open(entry, true)}
                      >
                        <MailOpen size={15} aria-hidden="true" /> 预览拆信
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="letter-empty">
              <div className="letter-keepsake" aria-hidden="true">
                <span><Heart size={20} strokeWidth={1.4} /></span>
              </div>
              <h3>{tab === "in" ? "还没有收到信" : "第一张信纸，等你落笔"}</h3>
              <p>
                {tab === "in"
                  ? "你寄来的每一封，我都会好好收着。"
                  : "写到一半，也可以先存成草稿。"}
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
