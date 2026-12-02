"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Mic, Sparkles } from "lucide-react";
import "./birthday-cake.css";

type Microphone = {
  context: AudioContext;
  stream?: MediaStream;
  frame?: number;
  timeout?: number;
};

function releaseMicrophone(mic: Microphone) {
  if (mic.frame !== undefined) cancelAnimationFrame(mic.frame);
  if (mic.timeout !== undefined) window.clearTimeout(mic.timeout);
  mic.stream?.getTracks().forEach((track) => track.stop());
  if (mic.context.state !== "closed") void mic.context.close().catch(() => {});
}

const bursts = [
  [0.5, 0.26, 0, 20],
  [0.22, 0.37, 240, 337],
  [0.78, 0.29, 420, 173],
  [0.32, 0.63, 680, 31],
  [0.66, 0.57, 840, 325],
  [0.52, 0.39, 1100, 46],
] as const;

function drawFireworks(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sparkCount = 32;
  const sparks = bursts.map(() =>
    Array.from({ length: sparkCount }, (_, index) => ({
      angle: (index / sparkCount) * Math.PI * 2 + Math.random() * 0.15,
      speed: 0.5 + Math.random() * 0.5,
      tone: Math.random() * 32 - 16,
    })),
  );
  let frame = 0;
  let width = 0;
  let height = 0;
  const start = performance.now();

  function paint(now: number) {
    if (!context) return;
    if (width !== window.innerWidth || height !== window.innerHeight) {
      width = window.innerWidth;
      height = window.innerHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
    }
    const elapsed = now - start;
    const radius = Math.min(Math.max(100, width * 0.28), 240);
    context.clearRect(0, 0, width, height);
    bursts.forEach(([x, y, delay, hue], index) => {
      const age = reduced ? 0.46 : (elapsed - delay) / 1000;
      if (age < 0 || age > 1.15) return;
      const travel = radius * (1 - Math.exp(-age * 2.25));
      const gravity = age * age * 40;
      const opacity = Math.min(1, (1.2 - age) * 1.35);
      for (const spark of sparks[index]) {
        const dx = Math.cos(spark.angle) * spark.speed;
        const dy = Math.sin(spark.angle) * spark.speed;
        const px = width * x + dx * travel;
        const py = height * y + dy * travel + gravity;
        context.beginPath();
        context.moveTo(px - dx * 11, py - dy * 11 - 2);
        context.lineTo(px, py);
        context.strokeStyle = `hsla(${hue + spark.tone}, 92%, 74%, ${opacity})`;
        context.lineWidth = 1.55;
        context.stroke();
        context.fillStyle = `rgba(255, 249, 225, ${opacity})`;
        context.fillRect(px - 1, py - 1, 2, 2);
      }
    });
    if (!reduced && elapsed < 2290) frame = requestAnimationFrame(paint);
  }
  frame = requestAnimationFrame(paint);
  return () => cancelAnimationFrame(frame);
}

export default function BirthdayCake({ cakeOnly, onContinue }: { cakeOnly: boolean; onContinue: () => void }) {
  const [lit, setLit] = useState(true);
  const [fireworks, setFireworks] = useState(false);
  const [listening, setListening] = useState(false);
  const [hint, setHint] = useState("");
  const mic = useRef<Microphone | null>(null);
  const candleIsOut = useRef(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const continueButton = useRef<HTMLButtonElement>(null);

  function stopListening() {
    const current = mic.current;
    mic.current = null;
    if (current) releaseMicrophone(current);
  }

  useEffect(() => {
    function handleVisibility() {
      if (!document.hidden || !mic.current) return;
      stopListening();
      setListening(false);
      setHint("可以再试一次，或直接点蜡烛。");
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      stopListening();
    };
  }, []);

  useEffect(() => {
    if (!fireworks || !canvas.current) return;
    const cancel = drawFireworks(canvas.current);
    const timer = window.setTimeout(
      () => setFireworks(false),
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 800 : 2350,
    );
    return () => {
      cancel?.();
      window.clearTimeout(timer);
    };
  }, [fireworks]);

  useEffect(() => {
    if (!lit) continueButton.current?.focus();
  }, [lit]);

  function extinguish() {
    if (candleIsOut.current) return;
    candleIsOut.current = true;
    stopListening();
    setListening(false);
    setHint("");
    setLit(false);
    setFireworks(true);
  }

  async function listenForBlow() {
    if (mic.current || candleIsOut.current) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
      setHint("当前浏览器打不开麦克风，直接点蜡烛也可以。");
      return;
    }
    let pending: Microphone | undefined;
    try {
      pending = { context: new AudioContext() };
      mic.current = pending;
      setListening(true);
      setHint("允许麦克风后，对着手机轻轻吹气。");
      void pending.context.resume().catch(() => {});
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      if (mic.current !== pending) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const active = pending;
      active.stream = stream;
      const analyser = active.context.createAnalyser();
      analyser.fftSize = 1024;
      active.context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const started = performance.now();
      let backgroundLevel = 0;
      let elevatedSince: number | null = null;

      setHint("麦克风已打开。请轻轻吹气。");
      active.timeout = window.setTimeout(() => {
        stopListening();
        setListening(false);
        setHint("可以再吹一次，或直接点蜡烛。");
      }, 20000);

      function sample(now: number) {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        const level = Math.sqrt(sum / samples.length);

        if (now - started < 320) {
          backgroundLevel = Math.max(backgroundLevel, level);
        } else if (level > Math.max(0.03, Math.min(backgroundLevel * 2.7 + 0.012, 0.16))) {
          elevatedSince ??= now;
          if (now - elevatedSince >= 135) {
            extinguish();
            return;
          }
        } else {
          elevatedSince = null;
        }
        active.frame = requestAnimationFrame(sample);
      }
      active.frame = requestAnimationFrame(sample);
    } catch {
      if (mic.current !== pending && pending) return;
      stopListening();
      setListening(false);
      setHint("麦克风没打开。直接点蜡烛，也能许愿。");
    }
  }

  return (
    <section className="birthday-cake">
      <div className="birthday-cake-copy">
        <h3>{lit ? "闭上眼，许个愿" : cakeOnly ? "愿你的心愿成真" : "生日快乐，小宝"}</h3>
        {lit ? <p>吹一口气，或轻点蜡烛。</p> : null}
      </div>
      <div className="birthday-cake-stage">
        <button
          className="birthday-cake-art"
          type="button"
          aria-label="轻点熄灭蜡烛"
          disabled={!lit}
          onClick={extinguish}
        >
          <span aria-hidden="true" className="birthday-cake-plate" />
          <span aria-hidden="true" className="birthday-cake-tier birthday-cake-tier-base" />
          <span aria-hidden="true" className="birthday-cake-tier birthday-cake-tier-top" />
          <span aria-hidden="true" className="birthday-cake-candles">
            {["left", "middle", "right"].map((position) => (
              <span className="birthday-cake-candle" key={position}>
                {lit ? <span className="birthday-cake-flame" /> : null}
              </span>
            ))}
          </span>
        </button>
      </div>
      <div className="birthday-cake-actions">
        {lit ? (
          <button type="button" className="birthday-cake-cta" disabled={listening} onClick={listenForBlow}>
            <Mic size={16} aria-hidden="true" /> {listening ? "正在等待吹气" : "开启麦克风"}
          </button>
        ) : (
          <button type="button" className="birthday-cake-cta" ref={continueButton} onClick={onContinue}>
            {cakeOnly ? "回到日常" : "翻开回忆"} <ArrowRight size={17} aria-hidden="true" />
          </button>
        )}
        {lit ? (
          <button type="button" className="birthday-cake-tap" onClick={extinguish}>
            <Sparkles size={14} aria-hidden="true" /> 点一下熄灭
          </button>
        ) : (
          <button type="button" className="birthday-cake-tap" disabled={fireworks} onClick={() => setFireworks(true)}>
            <Sparkles size={14} aria-hidden="true" /> 再放一次烟花
          </button>
        )}
        <p className="birthday-cake-hint" role="status">{hint}</p>
      </div>
      {fireworks ? <canvas ref={canvas} className="birthday-fireworks" aria-hidden="true" /> : null}
    </section>
  );
}
