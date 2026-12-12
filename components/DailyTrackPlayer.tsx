"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { connectCastWidget, recordingFrame, recordingLink } from "../lib/cast-widget";
import { LoaderCircle, Pause, Play, X } from "lucide-react";
import SoundtrackImport from "./SoundtrackImport";

const audioUrl = "/api/soundtrack/audio";
const castRecording = "https://audiomack.com/embed/song/lin-manuel-miranda/helpless-3628523";

export default function DailyTrackPlayer({
  canImport, interrupted, onRequestPlay, initialSoundtrack,
}: {
  canImport: boolean;
  interrupted: boolean;
  onRequestPlay: () => void;
  initialSoundtrack: boolean | null;
}) {
  const [control, setControl] = useState<HTMLElement | null>(null);
  const credits = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  // Keep the loaded audio card alive when folded so the song keeps playing.
  const [panel, setPanel] = useState<"unused" | "open" | "closed">("unused");
  const [ready, setReady] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const widget = useRef<ReturnType<typeof connectCastWidget> | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const wanted = useRef(false);
  const playAttempt = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [available, setAvailable] = useState(initialSoundtrack);
  const firstTapHandled = useRef(false);
  const [notice, setNotice] = useState("");
  const statusVersion = useRef(0);

  const checkFile = useCallback(async () => {
    const version = ++statusVersion.current;
    try {
      const response = await fetch("/api/soundtrack", { cache: "no-store" });
      const status = response.ok ? await response.json() : null;
      if (version !== statusVersion.current) return;
      if (typeof status?.available === "boolean") setAvailable(status.available);
      else setAvailable(previous => previous ?? false);
    } catch {
      if (version === statusVersion.current) setAvailable(previous => previous ?? false);
    }
  }, []);

  useEffect(() => {
    if (initialSoundtrack === null) void checkFile();
    function checkOnReturn() {
      if (!document.hidden) void checkFile();
    }
    document.addEventListener("visibilitychange", checkOnReturn);
    return () => {
      ++statusVersion.current;
      document.removeEventListener("visibilitychange", checkOnReturn);
    };
  }, [checkFile, initialSoundtrack]);

  useLayoutEffect(() => {
    setControl(document.getElementById("music-control"));
  }, []);

  useLayoutEffect(() => {
    if (available || fallback || !frame.current) return;
    setReady(false);
    const player = connectCastWidget(frame.current, {
      ready() { setReady(true); },
      playing() {
        firstTapHandled.current = true;
        wanted.current = true;
        setWaiting(false);
        setPlaying(true);
      },
      stopped() {
        wanted.current = false;
        setWaiting(false);
        setPlaying(false);
      },
      unavailable() {
        wanted.current = false;
        setWaiting(false);
        setPlaying(false);
        setFallback(true);
      },
    });
    widget.current = player;
    return () => {
      player.disconnect();
      widget.current = null;
    };
  }, [available, fallback]);

  const start = useCallback(() => {
    if (!available) {
      if (!widget.current?.ready) {
        // Preserve the next trusted gesture if the first tap beat the widget.
        firstTapHandled.current = false;
        return;
      }
      wanted.current = true;
      setWaiting(true);
      widget.current.play();
      return;
    }
    const media = audio.current;
    if (!media) return;
    const attempt = ++playAttempt.current;
    wanted.current = true;
    setNotice("");
    if (media.error) media.load();
    // Stay inside the tap handler so Safari can grant audible playback.
    void media.play().catch(() => {
      if (playAttempt.current !== attempt) return;
      wanted.current = false;
      setPlaying(false);
      setNotice("暂时无法播放，轻点可重试。");
      void checkFile();
    });
  }, [available, checkFile]);

  useLayoutEffect(() => {
    if ((!available && fallback) || firstTapHandled.current) return;
    function onFirstTap(event: MouseEvent) {
      if (!event.isTrusted || event.button !== 0 || document.hidden) return;
      if (event.target instanceof Element && event.target.closest(".duo-entry, .duo-dialog")) return;
      if (firstTapHandled.current) return;
      firstTapHandled.current = true;
      // The player has its own toggle. Never talk over a voice letter or a wish.
      const target = event.target;
      if (interrupted || !(target instanceof Element) ||
          control?.contains(target) || credits.current?.contains(target) ||
          target.closest("audio, video, input, textarea, select, .mail-reader, .birthday-cake, .daily-cake-entry, .holiday-link")) return;
      try {
        if (sessionStorage.getItem("atlas-music-muted") === "true") return;
      } catch { /* Storage may be unavailable. */ }
      start();
    }
    document.addEventListener("click", onFirstTap, true);
    return () => document.removeEventListener("click", onFirstTap, true);
  }, [available, control, fallback, interrupted, start]);

  useLayoutEffect(() => {
    widget.current?.setInterrupted(interrupted);
    if (interrupted) {
      setWaiting(false);
      setPlaying(false);
      ++playAttempt.current;
      audio.current?.pause();
      setPanel(previous => previous === "open" ? "closed" : previous);
    } else if (wanted.current) {
      if (available) setWaiting(false);
      start();
    }
  }, [interrupted, start, fallback, available]);

  const showCard = !available && fallback;
  const panelOpen = showCard && !interrupted && panel === "open";
  useEffect(() => {
    if (!panelOpen) return;
    function onPointer(event: PointerEvent) {
      if (event.target instanceof Node && !control?.contains(event.target)) setPanel("closed");
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setPanel("closed");
      trigger.current?.focus();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [control, panelOpen]);

  const loading = !available && !showCard && !ready;
  const label = !showCard
    ? (playing ? "暂停 Helpless" : waiting ? "取消加载 Helpless" : loading ? "正在载入 Helpless" : "播放 Helpless")
    : (panelOpen ? "收起《Helpless》播放器" : "展开《Helpless》播放器");

  function toggle() {
    if (interrupted) return;
    firstTapHandled.current = true;
    if (wanted.current) {
      wanted.current = false;
      ++playAttempt.current;
      widget.current?.pause();
      audio.current?.pause();
      setWaiting(false);
      setPlaying(false);
    } else {
      onRequestPlay();
      start();
    }
  }

  return (
    <>
      {!available && !showCard && <link rel="preconnect" href="https://w.soundcloud.com" />}
      {!available && (
        <div ref={credits} className="music-credits">
          {!showCard && (
            <a href={recordingLink} target="_blank" rel="noopener noreferrer">
              Helpless · Phillipa Soo <span>SoundCloud ↗</span>
            </a>
          )}
          {!showCard && (
            <div className="music-source">
              <button type="button" aria-expanded={expanded} aria-controls={popoverId}
                onClick={() => setExpanded(!expanded)}>原曲播放器</button>
              <div id={popoverId} className="music-source-slot" inert={!expanded}>
                <iframe ref={frame} title="Helpless · Phillipa Soo · SoundCloud"
                  src={recordingFrame} width="100%" height="166"
                  allow="autoplay; encrypted-media" referrerPolicy="no-referrer" />
              </div>
            </div>
          )}
          {canImport && available === false && (
            <details className="soundtrack-options">
              <summary>使用自己的音频</summary>
              <SoundtrackImport onImported={() => {
                ++statusVersion.current;
                wanted.current = false;
                setWaiting(false);
                setPlaying(false);
                setAvailable(true);
                setNotice("");
                setPanel("unused");
                trigger.current?.focus();
              }} />
            </details>
          )}
        </div>)}
      {control && createPortal(<>
        <button type="button" ref={trigger} className="music-toggle"
          onClick={!showCard ? toggle : () => setPanel(panelOpen ? "closed" : "open")}
          aria-label={label} title={label} aria-busy={loading || waiting} disabled={interrupted}
          aria-pressed={!showCard ? playing : undefined}
          aria-expanded={!showCard ? undefined : panelOpen}
          aria-controls={!showCard ? undefined : popoverId}>
          {panelOpen ? <X size={16} aria-hidden="true" />
            : (waiting || loading) ? <LoaderCircle className="music-wait" size={16} aria-hidden="true" />
            : playing ? <Pause size={16} aria-hidden="true" />
            : <Play size={16} aria-hidden="true" />}
        </button>
        {showCard && (
          <div id={popoverId} className="soundtrack-popover" hidden={!panelOpen}>
            {panel !== "unused" && !interrupted && (
              <div className="cast-recording-player">
                <span>连接原曲失败，请轻点下方播放。</span>
                <iframe title="Helpless · Audiomack 官方音频播放器" src={castRecording}
                  width="100%" height="252" allow="autoplay; encrypted-media" />
              </div>
            )}
          </div>
        )}
        <audio ref={audio} hidden preload="none" loop src={audioUrl}
          onPlaying={() => {
            if (interrupted || !wanted.current) { audio.current?.pause(); return; }
            ++statusVersion.current;
            setAvailable(true);
            setPlaying(true);
            setNotice("");
          }}
          onPause={() => {
            if (audio.current?.paused) {
              setPlaying(false);
              if (!interrupted) wanted.current = false;
            }
          }}
          onError={() => {
            if (available && wanted.current) {
              wanted.current = false;
              setPlaying(false);
              setNotice("暂时无法播放，轻点可重试。");
              void checkFile();
            }
          }}
        />
        {notice && available && <p className="soundtrack-notice" role="status">{notice}</p>}
      </>, control)}
    </>
  );
}
