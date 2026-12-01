"use client";
import { useRef, useState, useEffect } from "react";
import { AudioLines, Pause, Music2 } from "lucide-react";

// A quiet, original sixteen-bar motif, played only after a listener starts it.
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
  const gain = useRef<GainNode | null>(null);
  const voiceActive = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");
  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    if (ctx.current) void ctx.current.close().catch(() => {});
    ctx.current = null;
    gain.current = null;
  }
  useEffect(() => {
    function onVoice(event: Event) {
      voiceActive.current = (event as CustomEvent<boolean>).detail === true;
      if (gain.current && ctx.current)
        gain.current.gain.setTargetAtTime(
          voiceActive.current ? 0.055 : 0.4,
          ctx.current.currentTime,
          0.1,
        );
    }
    window.addEventListener("atlas-voice", onVoice);
    return () => {
      window.removeEventListener("atlas-voice", onVoice);
      stop();
    };
  }, []);
  async function toggle() {
    if (ctx.current) {
      stop();
      setOn(false);
      return;
    }
    setError("");
    try {
      const audio = new AudioContext();
      ctx.current = audio;
      await audio.resume();
      if (ctx.current !== audio) return;
      const master = audio.createGain();
      gain.current = master;
      master.gain.value = voiceActive.current ? 0.055 : 0.4;
      master.connect(audio.destination);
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
        env.connect(master);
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
      stop();
      setOn(false);
      setError("音乐未能播放，点击重试");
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
