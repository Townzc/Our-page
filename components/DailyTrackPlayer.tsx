"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Music2, Pause, Play } from "lucide-react";
import SoundtrackImport from "./SoundtrackImport";

const audioUrl = "/api/soundtrack/audio";
const castRecording = "https://audiomack.com/embed/song/lin-manuel-miranda/helpless-3628523";

export default function DailyTrackPlayer({
  canImport, interrupted, onRequestPlay,
}: { canImport: boolean; interrupted: boolean; onRequestPlay: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const wanted = useRef(false);
  const playAttempt = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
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
    void checkFile();
    function checkOnReturn() {
      if (!document.hidden) void checkFile();
    }
    document.addEventListener("visibilitychange", checkOnReturn);
    return () => {
      ++statusVersion.current;
      document.removeEventListener("visibilitychange", checkOnReturn);
    };
  }, [checkFile]);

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

  useLayoutEffect(() => {
    if (interrupted) {
      ++playAttempt.current;
      audio.current?.pause();
    } else if (wanted.current) {
      start();
    }
  }, [interrupted, start]);

  const label = playing ? "暂停 Helpless" : "播放 Helpless";

  function toggle() {
    if (interrupted) return;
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
    <>
      {available ? (
        <button type="button" className="music-toggle" onClick={toggle}
          aria-label={label} title={label} disabled={interrupted} aria-pressed={playing}>
          <Music2 size={16} aria-hidden="true" />
          <span>Helpless</span>
          {playing ? <Pause size={13} /> : <Play size={13} />}
        </button>
      ) : (
        <div className="cast-recording-player">
          {available === null ? <span role="status">配乐加载中…</span> : interrupted ? (
            <span className="cast-recording-interrupted">Helpless · 已暂停</span>
          ) : (
            <iframe title="Helpless · Audiomack 官方音频播放器" src={castRecording}
              width="100%" height="252" allow="autoplay; encrypted-media" />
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
      {canImport && available === false && (
        <details className="soundtrack-setup soundtrack-options">
          <summary>使用自己的音频</summary>
          <SoundtrackImport onImported={() => {
            ++statusVersion.current;
            setAvailable(true);
            setNotice("");
          }} />
        </details>
      )}
      {notice && available && <p className="soundtrack-notice" role="status">{notice}</p>}
    </>
  );
}
