"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Music2, Pause, Play, Upload } from "lucide-react";
import SoundtrackImport from "./SoundtrackImport";

const audioUrl = "/api/soundtrack/audio";

export default function DailyTrackPlayer({
  canImport, interrupted, onRequestPlay,
}: { canImport: boolean; interrupted: boolean; onRequestPlay: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const wanted = useRef(false);
  const playAttempt = useRef(0);
  const offerImportIfMissing = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const statusVersion = useRef(0);

  const checkFile = useCallback(async () => {
    const version = ++statusVersion.current;
    try {
      const response = await fetch("/api/soundtrack", { cache: "no-store" });
      if (!response.ok) return;
      const status = await response.json();
      if (version !== statusVersion.current || typeof status.available !== "boolean") return;
      setAvailable(status.available);
      if (status.available) setSetupOpen(false);
      else if (offerImportIfMissing.current) {
        offerImportIfMissing.current = false;
        setSetupOpen(true);
      }
    } catch { /* Playback can be tried directly when the status request fails. */ }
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

  const needsImport = available === false && canImport;
  const label = needsImport ? "导入 Helpless" : available === false ? "配乐待导入" : playing ? "暂停 Helpless" : "播放 Helpless";

  function toggle() {
    if (needsImport) {
      setSetupOpen(!setupOpen);
      return;
    }
    if (interrupted) return;
    if (wanted.current) {
      wanted.current = false;
      offerImportIfMissing.current = false;
      ++playAttempt.current;
      audio.current?.pause();
      setPlaying(false);
    } else {
      offerImportIfMissing.current = canImport && available === null;
      onRequestPlay();
      start();
    }
  }

  return (
    <>
      <button type="button" className="music-toggle" onClick={toggle}
        aria-label={label} title={label} disabled={interrupted}
        aria-pressed={needsImport ? undefined : playing}
        aria-expanded={needsImport ? setupOpen : undefined}>
        <Music2 size={16} aria-hidden="true" />
        <span>{needsImport ? "导入 Helpless" : available === false ? "配乐待导入" : "Helpless"}</span>
        {needsImport ? <Upload size={13} /> : playing ? <Pause size={13} /> : <Play size={13} />}
      </button>
      <audio ref={audio} hidden preload="none" loop src={audioUrl}
        onPlaying={() => {
          if (interrupted || !wanted.current) { audio.current?.pause(); return; }
          ++statusVersion.current;
          offerImportIfMissing.current = false;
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
      {needsImport && setupOpen && (
        <div className="soundtrack-setup">
          <SoundtrackImport onImported={() => {
            ++statusVersion.current;
            setSetupOpen(false);
            setAvailable(true);
            setNotice("");
          }} />
        </div>
      )}
      {notice && !needsImport && (
        <p className="soundtrack-notice" role="status">
          {available === false ? "《Helpless》的音频还在等导入。" : notice}
        </p>
      )}
    </>
  );
}
