"use client";
import { useRef, useState, useEffect } from "react";
import { AudioLines, Pause, Music2 } from "lucide-react";

type BirthdayCue = "prepare" | "celebrate" | "release";
const birthdayCueEvent = "atlas-birthday-music";
const muteKey = "atlas-music-muted";
const normalVolume = 0.4;
const narrationMix = 0.055 / normalVolume;
const birthdayFadeSeconds = 3.2;

export function cueBirthdayMusic(cue: BirthdayCue) {
  window.dispatchEvent(new CustomEvent(birthdayCueEvent, { detail: cue }));
}

// The site's original piano motif, shared by the header and birthday scene.
const chords = [
  [50, 57, 61, 66],
  [47, 54, 59, 62],
  [43, 50, 54, 59],
  [45, 52, 57, 61],
];
const melody = [
  [69, 0, 66, 64, 0, 62],
  [66, 0, 62, 61, 59, 0],
  [62, 0, 66, 69, 67, 0],
  [64, 0, 61, 62, 0, 0],
];
export default function Music() {
  const ctx = useRef<AudioContext | null>(null);
  const voiceMix = useRef<GainNode | null>(null);
  const requested = useRef(false);
  const muted = useRef(false);
  const voiceActive = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (ctx.current) void ctx.current.close().catch(() => {});
    ctx.current = null;
    voiceMix.current = null;
    requested.current = false;
  }
  function getContext() {
    return (ctx.current ??= new AudioContext());
  }

  useEffect(() => {
    try {
      muted.current = sessionStorage.getItem(muteKey) === "true";
    } catch { /* Playback also works with browser storage disabled. */ }

    function onVoice(event: Event) {
      voiceActive.current = (event as CustomEvent<boolean>).detail === true;
      if (voiceMix.current && ctx.current) {
        voiceMix.current.gain.setTargetAtTime(
          voiceActive.current ? narrationMix : 1, ctx.current.currentTime, 0.1,
        );
      }
    }
    function onBirthday(event: Event) {
      const cue = (event as CustomEvent<BirthdayCue>).detail;
      if (cue === "release") {
        if (!requested.current) stop();
      } else if (!muted.current && cue === "prepare") {
        // Unlock on the microphone tap. The detected blow arrives outside a user gesture.
        try {
          void getContext().resume().catch(() => {});
        } catch { /* The cake is usable on devices without audio output. */ }
      } else if (!muted.current && cue === "celebrate") {
        void play(true);
      }
    }
    window.addEventListener("atlas-voice", onVoice);
    window.addEventListener(birthdayCueEvent, onBirthday);
    return () => {
      window.removeEventListener("atlas-voice", onVoice);
      window.removeEventListener(birthdayCueEvent, onBirthday);
      stop();
    };
  }, []);

  async function play(fadeIn: boolean) {
    requested.current = true;
    setError("");
    let attempted: AudioContext | undefined;
    try {
      const audio = getContext();
      attempted = audio;
      if (audio.state !== "running") await audio.resume();
      if (ctx.current !== audio || timer.current !== null) return;
      const master = audio.createGain();
      const now = audio.currentTime;
      master.gain.setValueAtTime(fadeIn ? 0 : normalVolume, now);
      if (fadeIn) master.gain.linearRampToValueAtTime(normalVolume, now + birthdayFadeSeconds);
      master.connect(audio.destination);
      const mix = audio.createGain();
      mix.gain.value = voiceActive.current ? narrationMix : 1;
      mix.connect(master);
      voiceMix.current = mix;
      function note(
        pitch: number,
        start: number,
        length: number,
        gain: number,
      ) {
        const osc = audio.createOscillator(),
          env = audio.createGain();
        osc.type = "sine";
        osc.frequency.value = 440 * Math.pow(2, (pitch - 69) / 12);
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(gain, start + 0.028);
        env.gain.exponentialRampToValueAtTime(0.0001, start + length);
        osc.connect(env);
        env.connect(mix);
        osc.start(start);
        osc.stop(start + length + 0.02);
      }
      let beat = 0,
        time = audio.currentTime + 0.08;
      const schedule = () => {
        if (time < audio.currentTime) time = audio.currentTime + 0.04;
        while (time < audio.currentTime + 0.45) {
          const bar = Math.floor(beat / 6) % 4,
            step = beat % 6;
          note(chords[bar][[0, 1, 2, 3, 2, 1][step]], time, 1.65, 0.12);
          const high = melody[bar][step];
          if (high) note(high, time + 0.012, 1.9, 0.095);
          beat++;
          time += 0.48;
        }
      };
      schedule();
      timer.current = setInterval(schedule, 150);
      setOn(true);
    } catch {
      if (attempted && attempted !== ctx.current) return;
      stop();
      setOn(false);
      setError("音乐未能播放，点击重试");
    }
  }
  function toggle() {
    muted.current = requested.current;
    try {
      sessionStorage.setItem(muteKey, String(muted.current));
    } catch { /* Keep the preference in memory for this visit. */ }
    if (muted.current) {
      stop();
      setOn(false);
    } else {
      void play(false);
    }
  }

  return (
    <button
      className={"music-toggle " + (on ? "playing" : "")}
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "暂停配乐" : "播放配乐"}
      title={error || "原创钢琴小曲 · 夜航"}
    >
      {on ? <Pause size={14} /> : <Music2 size={15} />}
      <span>{error || (on ? "暂停配乐" : "播放配乐")}</span>
      <AudioLines size={15} className="wave" />
    </button>
  );
}
