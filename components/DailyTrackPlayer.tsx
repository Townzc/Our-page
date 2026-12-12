"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Pause, Play, X } from "lucide-react";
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
  const control = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  // Keep the loaded audio card alive when folded so the song keeps playing.
  const [panel, setPanel] = useState<"unused" | "open" | "closed">("unused");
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

  const start = useCallback(() => {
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
  }, [checkFile]);

  useEffect(() => {
    if (!available || firstTapHandled.current) return;
    function onFirstTap(event: MouseEvent) {
      if (!event.isTrusted || event.button !== 0 || document.hidden) return;
      firstTapHandled.current = true;
      document.removeEventListener("click", onFirstTap, true);
      // The player has its own toggle. Never talk over a voice letter or a wish.
      const target = event.target;
      if (interrupted || wanted.current || !(target instanceof Element) ||
          control.current?.contains(target) ||
          target.closest("audio, video, input, textarea, select, .mail-reader, .birthday-cake, .daily-cake-entry, .holiday-link")) return;
      try {
        if (sessionStorage.getItem("atlas-music-muted") === "true") return;
      } catch { /* Storage may be unavailable. */ }
      start();
    }
    document.addEventListener("click", onFirstTap, true);
    return () => document.removeEventListener("click", onFirstTap, true);
  }, [available, interrupted, start]);

  useLayoutEffect(() => {
    if (interrupted) {
      ++playAttempt.current;
      audio.current?.pause();
      setPanel(previous => previous === "open" ? "closed" : previous);
    } else if (wanted.current) {
      start();
    }
  }, [interrupted, start]);

  const panelOpen = !available && !interrupted && panel === "open";
  useEffect(() => {
    if (!panelOpen) return;
    function onPointer(event: PointerEvent) {
      if (event.target instanceof Node && !control.current?.contains(event.target)) setPanel("closed");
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
  }, [panelOpen]);

  const label = available
    ? (playing ? "暂停 Helpless" : "播放 Helpless")
    : (panelOpen ? "收起《Helpless》播放器" : "展开《Helpless》播放器");

  function toggle() {
    if (interrupted) return;
    firstTapHandled.current = true;
    if (wanted.current) {
      wanted.current = false;
      ++playAttempt.current;
      audio.current?.pause();
      setPlaying(false);
    } else {
      onRequestPlay();
      start();
    }
  }

  return (
    <div className="soundtrack-control" ref={control}>
      <button type="button" ref={trigger} className="music-toggle"
        onClick={available ? toggle : () => setPanel(panelOpen ? "closed" : "open")}
        aria-label={label} title={label} disabled={interrupted}
        aria-pressed={available ? playing : undefined}
        aria-expanded={available ? undefined : panelOpen}
        aria-controls={available ? undefined : popoverId}>
        {panelOpen ? <X size={16} aria-hidden="true" />
          : available && playing ? <Pause size={16} aria-hidden="true" />
          : <Play size={16} aria-hidden="true" />}
      </button>
      {!available && (
        <div id={popoverId} className="soundtrack-popover" hidden={!panelOpen}>
          {panel !== "unused" && (
            <>
              <div className="cast-recording-player">
                {available === null ? <span role="status">配乐加载中…</span> : !interrupted && (
                  <iframe title="Helpless · Audiomack 官方音频播放器" src={castRecording}
                    width="100%" height="252" allow="autoplay; encrypted-media" />
                )}
              </div>
              {canImport && available === false && (
                <details className="soundtrack-setup soundtrack-options">
                  <summary>使用自己的音频</summary>
                  <SoundtrackImport onImported={() => {
                    ++statusVersion.current;
                    setAvailable(true);
                    setNotice("");
                    setPanel("unused");
                    trigger.current?.focus();
                  }} />
                </details>
              )}
            </>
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
          if (wanted.current) {
            wanted.current = false;
            setPlaying(false);
            setNotice("暂时无法播放，轻点可重试。");
            void checkFile();
          }
        }}
      />
      {notice && available && <p className="soundtrack-notice" role="status">{notice}</p>}
    </div>
  );
}
