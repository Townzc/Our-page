"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Mic, Sparkles } from "lucide-react";
import CakeArt from "./CakeArt";
import { cueBirthdayMusic } from "./Music";
import BirthdayFireworks from "./BirthdayFireworks";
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

export default function BirthdayCake({ cakeOnly, onContinue }: { cakeOnly: boolean; onContinue: () => void }) {
  const [lit, setLit] = useState(true);
  const [fireworks, setFireworks] = useState(false);
  const [listening, setListening] = useState(false);
  const [hint, setHint] = useState("");
  const mic = useRef<Microphone | null>(null);
  const candleIsOut = useRef(false);
  const continueButton = useRef<HTMLButtonElement>(null);

  function stopListening() {
    const current = mic.current;
    mic.current = null;
    if (current) {
      releaseMicrophone(current);
      cueBirthdayMusic("release");
    }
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
      cueBirthdayMusic("finish");
    };
  }, []);

  useEffect(() => {
    if (!lit && !fireworks) continueButton.current?.focus({ preventScroll: true });
  }, [lit, fireworks]);

  function startFireworks() {
    cueBirthdayMusic("celebrate");
    setFireworks(true);
  }

  function finishFireworks() {
    cueBirthdayMusic("finish");
    setFireworks(false);
  }

  function extinguish() {
    if (candleIsOut.current) return;
    candleIsOut.current = true;
    startFireworks();
    stopListening();
    setListening(false);
    setHint("");
    setLit(false);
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
      cueBirthdayMusic("prepare");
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
        {lit ? <p>吹灭蜡烛，送你一场烟花。</p> : null}
      </div>
      <CakeArt lit={lit} onExtinguish={extinguish} />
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
          <button type="button" className="birthday-cake-tap" disabled={fireworks} onClick={startFireworks}>
            <Sparkles size={14} aria-hidden="true" /> 再放一次烟花
          </button>
        )}
        <p className="birthday-cake-hint" role="status">{hint}</p>
      </div>
      {fireworks ? <BirthdayFireworks onFinish={finishFireworks} /> : null}
    </section>
  );
}
