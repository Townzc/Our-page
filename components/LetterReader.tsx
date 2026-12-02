"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Feather,
  Headphones,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { setVoicePlaying } from "./LetterVoice";
import "./letter-reader.css";

export type InkCue = { at: number; offset: number };
export type ReaderLetter = {
  title: string;
  body: string;
  image: string | null;
  voice: string | null;
  cues?: InkCue[];
};

type Passage = { text: string; bold: boolean; start: number; end: number };

function typeset(body: string) {
  let offset = 0;
  const paragraphs: Passage[][] = [];
  for (const line of body.replace(/\r\n?/g, "\n").split("\n")) {
    if (!line.trim()) continue;
    const passages: Passage[] = [];
    line.split(/(\*\*[^*\n]+\*\*)/g).forEach((run, index) => {
      const bold = index % 2 === 1;
      const raw = bold ? run.slice(2, -2) : run;
      // Short runs keep the ink edge close to the spoken character as lines wrap.
      for (const match of raw.matchAll(
        /[^，。！？、；：,.!?;:\s]{1,8}|[，。！？、；：,.!?;:\s]+/gu,
      )) {
        const text = match[0];
        const start = offset;
        offset += Array.from(text).length;
        passages.push({ text, bold, start, end: offset });
      }
    });
    paragraphs.push(passages);
  }
  return { paragraphs, length: offset };
}

function inkPosition(
  time: number,
  duration: number,
  length: number,
  cues?: InkCue[],
) {
  if (!length || !duration) return 0;
  if (time >= duration) return length;
  let from = { at: 0, offset: 0 };
  let to = { at: duration, offset: length };
  for (const cue of cues ?? []) {
    if (
      !Number.isFinite(cue.at) ||
      !Number.isFinite(cue.offset) ||
      cue.at < from.at ||
      cue.at > duration ||
      cue.offset < from.offset ||
      cue.offset > length
    )
      continue;
    if (cue.at > time) {
      to = cue;
      break;
    }
    from = cue;
  }
  if (to.at === from.at) return from.offset;
  return (
    from.offset +
    ((to.offset - from.offset) * (time - from.at)) / (to.at - from.at)
  );
}

function clock(seconds: number) {
  return (
    Math.floor(seconds / 60) +
    ":" +
    String(Math.floor(seconds % 60)).padStart(2, "0")
  );
}

export default function LetterReader({
  letter,
  pending,
  onClose,
}: {
  letter: ReaderLetter;
  pending: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const activeRun = useRef<HTMLSpanElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [stage, setStage] = useState<"envelope" | "opening" | "reading">(
    "envelope",
  );
  const [following, setFollowing] = useState(Boolean(letter.voice));
  const [autoScroll, setAutoScroll] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [playError, setPlayError] = useState("");
  const book = useMemo(() => typeset(letter.body), [letter.body]);
  const ink = following
    ? inkPosition(time, duration, book.length, letter.cues)
    : book.length;
  const activeCharacter = Math.floor(ink);

  useEffect(() => {
    const modal = dialog.current;
    const previouslyFocused = document.activeElement;
    const oldOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    modal?.showModal();
    return () => {
      modal?.close();
      document.documentElement.style.overflow = oldOverflow;
      setVoicePlaying(false);
      if (
        previouslyFocused instanceof HTMLElement &&
        previouslyFocused.isConnected
      )
        previouslyFocused.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const player = audio.current;
    return () => player?.pause();
  }, [letter.voice]);

  useEffect(() => {
    if (stage !== "opening") return;
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : 850;
    const timer = window.setTimeout(() => setStage("reading"), delay);
    return () => window.clearTimeout(timer);
  }, [stage]);

  useEffect(() => {
    if (stage === "reading") heading.current?.focus({ preventScroll: true });
  }, [stage]);

  useEffect(() => {
    const scroller = page.current;
    const active = activeRun.current;
    if (
      stage !== "reading" ||
      !following ||
      !autoScroll ||
      !active ||
      !scroller
    )
      return;
    const frame = scroller.getBoundingClientRect();
    const position = active.getBoundingClientRect();
    if (
      position.top < frame.top ||
      position.bottom > frame.top + frame.height * 0.8
    ) {
      scroller.scrollTo({
        top:
          scroller.scrollTop + position.top - frame.top - frame.height * 0.32,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  }, [activeCharacter, autoScroll, following, stage]);

  function updatePlayback(active: boolean) {
    setPlaying(active);
    setVoicePlaying(active);
  }
  function play() {
    const player = audio.current;
    if (!player) return;
    setPlayError("");
    if (player.ended) player.currentTime = 0;
    // Keep play() in the tap handler so Safari retains the gesture permission.
    void player.play().catch((error: Error) => {
      if (error.name !== "AbortError")
        setPlayError("录音暂未播放，可以点播放重试，或切换为自行阅读。");
    });
  }
  function unseal() {
    if (stage !== "envelope" || pending) return;
    setFollowing(Boolean(letter.voice) && !audio.current?.error);
    setStage("opening");
    if (letter.voice) play();
  }
  function measure() {
    const seconds = audio.current?.duration;
    if (seconds && Number.isFinite(seconds)) setDuration(seconds);
  }

  return (
    <dialog
      ref={dialog}
      className="mail-reader"
      data-stage={stage}
      aria-label={letter.title || "读信"}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header className="mail-reader-bar">
        <button type="button" onClick={onClose} aria-label="退出读信">
          <ArrowLeft size={17} /> 返回
        </button>
        {stage === "reading" && letter.voice && book.length > 0 && (
          <button
            type="button"
            aria-pressed={following && autoScroll}
            onClick={() => {
              setFollowing(!(following && autoScroll));
              setAutoScroll(true);
            }}
          >
            {following && autoScroll ? (
              <BookOpen size={16} />
            ) : (
              <Headphones size={16} />
            )}
            {following && autoScroll ? "自行阅读" : "跟随朗读"}
          </button>
        )}
      </header>

      {letter.voice && (
        <audio
          ref={audio}
          src={letter.voice}
          preload="auto"
          aria-label="随信录音"
          onLoadedMetadata={measure}
          onDurationChange={measure}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
          onSeeked={(event) => setTime(event.currentTarget.currentTime)}
          onPlaying={() => updatePlayback(true)}
          onPause={() => updatePlayback(false)}
          onEnded={() => {
            updatePlayback(false);
            setTime(audio.current?.duration || 0);
          }}
          onError={() => {
            updatePlayback(false);
            setFollowing(false);
            setPlayError("这段录音暂时无法播放，仍可阅读整封信。");
          }}
        />
      )}

      {stage !== "envelope" && (
        <div className="mail-reading-room">
          <div
            ref={page}
            className="mail-paper-scroll"
            onTouchMove={() => {
              if (following) setAutoScroll(false);
            }}
            onWheel={() => {
              if (following) setAutoScroll(false);
            }}
          >
            <article className="mail-paper">
              <header className="mail-paper-heading">
                <Feather size={28} strokeWidth={1.1} aria-hidden="true" />
                <h2 ref={heading} tabIndex={-1}>
                  {letter.title || "给你的信"}
                </h2>
              </header>
              <div className="mail-words">
                {book.paragraphs.map((passages, index) => (
                  <p key={index}>
                    {passages.map((run) => {
                      const Tag = run.bold ? "strong" : "span";
                      const current =
                        following && ink >= run.start && ink < run.end;
                      const fraction =
                        (ink - run.start) / (run.end - run.start);
                      return (
                        <Tag
                          key={run.start}
                          ref={current ? activeRun : undefined}
                          className={
                            ink >= run.end
                              ? "mail-ink-set"
                              : current
                                ? "mail-ink-moving"
                                : "mail-ink-pending"
                          }
                          style={
                            current
                              ? {
                                  backgroundImage: `linear-gradient(90deg, var(--written-ink) ${fraction * 100 - 7}%, var(--waiting-ink) ${fraction * 100 + 7}%)`,
                                }
                              : undefined
                          }
                        >
                          {run.text}
                        </Tag>
                      );
                    })}
                  </p>
                ))}
              </div>
              {letter.image && (
                <img
                  className="mail-photo"
                  src={letter.image}
                  alt="随信附上的照片"
                />
              )}
            </article>
          </div>
          {letter.voice && (
            <div className="mail-audio-dock">
              {playError && <p role="status">{playError}</p>}
              <div className="mail-audio-controls">
                <button
                  type="button"
                  className="mail-audio-button"
                  onClick={() => (playing ? audio.current?.pause() : play())}
                  aria-label={
                    playing
                      ? "暂停录音"
                      : time >= duration && duration > 0
                        ? "重新播放录音"
                        : "播放录音"
                  }
                >
                  {playing ? (
                    <Pause size={16} />
                  ) : time >= duration && duration > 0 ? (
                    <RotateCcw size={16} />
                  ) : (
                    <Play size={16} />
                  )}
                </button>
                <span className="mail-audio-label">随信朗读</span>
                <input
                  type="range"
                  aria-label="朗读进度"
                  max={duration || 1}
                  min={0}
                  step={0.1}
                  disabled={!duration}
                  value={Math.min(time, duration)}
                  onChange={(event) => {
                    if (audio.current) {
                      setAutoScroll(true);
                      audio.current.currentTime = Number(event.target.value);
                      setTime(audio.current.currentTime);
                    }
                  }}
                />
                <span className="mail-audio-time">
                  {clock(time)} / {clock(duration)}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {stage !== "reading" && (
        <button
          type="button"
          className="mail-envelope-surface"
          disabled={pending || stage === "opening"}
          onClick={unseal}
          aria-label={
            pending
              ? "正在取信"
              : letter.voice
                ? "拆开信封并播放录音"
                : "拆开信封"
          }
        >
          <span className="mail-envelope-pocket" aria-hidden="true" />
          <span className="mail-envelope-flap" aria-hidden="true" />
          <span className="mail-seal" aria-hidden="true">
            <span>亲启</span>
          </span>
          <span className="mail-envelope-address">
            {letter.title || "给你的信"}
          </span>
          <span className="mail-envelope-hint">
            {pending
              ? "正在取信…"
              : letter.voice
                ? "轻点火漆，拆信听我读"
                : "轻点火漆，展开信纸"}
          </span>
        </button>
      )}
    </dialog>
  );
}
