"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import DailyTrackPlayer from "./DailyTrackPlayer";
import { playBirthdaySong } from "../lib/birthday-song";

type BirthdayCue = "prepare" | "celebrate" | "release" | "finish";
const birthdayCueEvent = "atlas-birthday-music";
const muteKey = "atlas-music-muted";
const alternateTrack = "lin-manuel-miranda";
const alternateSong = "helpless-3628523";

export function cueBirthdayMusic(cue: BirthdayCue) {
  window.dispatchEvent(new CustomEvent(birthdayCueEvent, { detail: cue }));
}

export default function Music() {
  const [voiceActive, setVoiceActive] = useState(false);
  const [birthdayActive, setBirthdayActive] = useState(false);
  const interrupted = voiceActive || birthdayActive;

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

      // Give the microphone and the birthday melody exclusive use of the sound.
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

  return (
    <DailyTrackPlayer
      interrupted={interrupted}
      onRequestPlay={() => {
        try { sessionStorage.removeItem(muteKey); } catch { /* Storage is optional. */ }
      }}
      fallback={(
        <>
          <p className="daily-track-status" role="status">轻点下方播放键，用 Audiomack 收听整首。</p>
          <iframe
            title="Audiomack · Helpless · 汉密尔顿百老汇原卡司"
            src={`https://audiomack.com/embed/song/${alternateTrack}/${alternateSong}`}
            height="252"
            allow="autoplay; encrypted-media"
          />
          <a href={`https://audiomack.com/${alternateTrack}/song/${alternateSong}`} target="_blank" rel="noreferrer">
            在 Audiomack 中打开 <ExternalLink size={12} aria-hidden="true" />
          </a>
        </>
      )}
    />
  );
}
