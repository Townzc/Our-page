"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ExternalLink, Music2 } from "lucide-react";
import { playBirthdaySong } from "../lib/birthday-song";

type BirthdayCue = "prepare" | "celebrate" | "release" | "finish";
const birthdayCueEvent = "atlas-birthday-music";
const muteKey = "atlas-music-muted";
const trackPath = "/album/hamilton-an-american-musical-original-broadway-cast/1025210938?i=1025212458";

export function cueBirthdayMusic(cue: BirthdayCue) {
  window.dispatchEvent(new CustomEvent(birthdayCueEvent, { detail: cue }));
}

export default function Music() {
  const [open, setOpen] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [birthdayActive, setBirthdayActive] = useState(false);
  const interrupted = voiceActive || birthdayActive;
  const showPlayer = open && !interrupted;

  useEffect(() => {
    let audio: AudioContext | null = null;
    let cancelSong: (() => void) | null = null;
    let celebrating = false;

    function disposeAudio() {
      celebrating = false;
      cancelSong?.();
      cancelSong = null;
      if (audio) void audio.close().catch(() => {});
      audio = null;
    }

    async function handleCue(cue: BirthdayCue) {
      if (cue === "release" && celebrating) return;
      if (cue === "release" || cue === "finish") {
        disposeAudio();
        setBirthdayActive(false);
        return;
      }

      // The Apple iframe owns its playback. Unmount it for the microphone and birthday song.
      setBirthdayActive(true);
      if (celebrating) return;
      celebrating = cue === "celebrate";
      try {
        if (sessionStorage.getItem(muteKey) === "true") return;
      } catch { /* Browser storage is optional. */ }
      try {
        const context = (audio ??= new AudioContext());
        // "prepare" runs on the microphone tap, before the detected blow.
        if (context.state !== "running") await context.resume();
        if (cue === "celebrate" && context === audio && celebrating && !cancelSong) {
          cancelSong = playBirthdaySong(context);
        }
      } catch { /* The fireworks can also be enjoyed without audio output. */ }
    }

    function onBirthday(event: Event) {
      void handleCue((event as CustomEvent<BirthdayCue>).detail);
    }
    function onVoice(event: Event) {
      setVoiceActive((event as CustomEvent<boolean>).detail === true);
    }
    function onVisibility() {
      if (!celebrating || !audio) return;
      void (document.hidden ? audio.suspend() : audio.resume()).catch(() => {});
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("atlas-voice", onVoice);
    window.addEventListener(birthdayCueEvent, onBirthday);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("atlas-voice", onVoice);
      window.removeEventListener(birthdayCueEvent, onBirthday);
      disposeAudio();
    };
  }, []);

  function togglePlayer() {
    if (!open) {
      try { sessionStorage.removeItem(muteKey); } catch { /* Storage is optional. */ }
    }
    setOpen(!open);
  }

  return (
    <>
      <button
        type="button"
        className="music-toggle"
        aria-expanded={showPlayer}
        aria-controls="daily-soundtrack"
        aria-label={showPlayer ? "关闭 Helpless 播放器" : "打开日常配乐 Helpless"}
        disabled={interrupted}
        onClick={togglePlayer}
      >
        <Music2 size={15} aria-hidden="true" />
        <span lang="en">Helpless</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <section id="daily-soundtrack" className="daily-soundtrack" aria-label="日常配乐" hidden={!showPlayer}>
        {showPlayer && (
          <>
            <iframe
              title="Apple Music · Helpless · 汉密尔顿原百老汇卡司"
              src={`https://embed.music.apple.com${trackPath}`}
              height="175"
              allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
              sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
            />
            <a href={`https://music.apple.com${trackPath}`} target="_blank" rel="noreferrer">
              在 Apple Music 中打开 <ExternalLink size={12} aria-hidden="true" />
            </a>
          </>
        )}
      </section>
    </>
  );
}
