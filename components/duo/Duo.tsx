"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Gamepad2, Keyboard, Maximize, Minimize,
  Pause, Play, RotateCcw, Volume2, VolumeX, Wifi, X,
} from "lucide-react";
import type { Member } from "../../lib/local";
import { Match, type Phase } from "./match";
import { allHearts, stages, type Side, type Sound } from "./game";
import { Chimes } from "./sound";
import { paint } from "./paint";
import "./duo.css";

const progressKey = "our-atlas-duo-stamps";
const controls = [
  ["KeyA", "KeyD", "KeyW"], ["ArrowLeft", "ArrowRight", "ArrowUp"],
];
const actions = ["left","right","jump"] as const;
type View = { phase: Phase; level: number; hearts: number; lights: number; online: boolean };
const initial: View = { phase: "menu", level: 0, hearts: 0, lights: 0, online: false };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };

function hint(view: View) {
  if (view.hearts === allHearts(view)) return "爱心集齐了！一起站到信封下";
  if (view.level === 1 && view.lights === 1) return "别松开！等另一人踩亮右岸开关";
  if (view.level === 1 && view.lights === 3) return "桥已固定，过桥去右上角碰头";
  if (view.level === 3 && view.lights === 3) return "中间的平台升起来了，往回跳！";
  return stages[view.level].hint;
}

function Guide({ id, online }: { id: Side; online: boolean }) {
  const keys = id ? ["←", "→", "↑"] : ["A", "D", "W"];
  return (
    <div className={"duo-guide duo-p" + id}>
      <b>{id+1}P{online ? " · 你" : ""}</b>
      <kbd>{keys[0]}</kbd><kbd>{keys[1]}</kbd>移动<kbd>{keys[2]}</kbd>跳跃
    </div>
  );
}

export default function Duo({ member, onClose }: { member: Member; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Match | null>(null);
  const sound = useRef<Chimes | null>(null);
  const [muted, setMuted] = useState(false);
  const mute = useRef(false);
  const [view, setView] = useState(initial);
  const [badges, setBadges] = useState(0);
  const [full, setFull] = useState(false);
  const side = member === "a" ? 0 : 1;
  const { level, phase, online } = view;
  const stage = stages[level];
  const playing = phase === "play", paused = phase === "paused";
  const menu = phase === "menu", won = phase === "won";
  const waiting = phase === "waiting" || phase === "connecting" || phase === "failed";

  function unlock() {
    if (!mute.current) sound.current?.unlock();
  }
  function begin(linked: boolean) {
    unlock();
    game.current?.start(linked);
    canvas.current?.focus({ preventScroll: true });
  }
  function toggleSound() {
    mute.current = !mute.current;
    setMuted(mute.current);
    if (!mute.current) {
      unlock();
      sound.current?.play("heart");
    }
  }

  useEffect(() => {
    const box = dialog.current!, screen = canvas.current!;
    if (!document.fullscreenEnabled) box.querySelector(".duo-max")?.setAttribute("hidden", "");
    const ctx = screen.getContext("2d")!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const chimes = new Chimes();
    sound.current = chimes;
    const dust: Spark[] = [];
    const pop = (kind: Sound, x: number, y: number) => {
      if (!mute.current) chimes.play(kind);
      if (reduced) return;
      const win = kind === "win";
      const colors = kind === "water" ? ["#8dd9ef", "#e0f1fc"] : ["#ffe389","#ffa1b7","#fffcd0","#aeffe4"];
      for (let i=0; i<(win ? 92 : kind==="jump" ? 4 : 14); i++) {
        dust.push({ x: win ? Math.random()*480 : x, y: win ? 0 : y,
          vx: (Math.random()-.5)*95, vy: win ? Math.random()*55 : -Math.random()*56,
          life: win ? 1+Math.random()*1.5 : .26+Math.random()*.25, color: colors[i%colors.length] });
      }
    };
    const match = new Match(side,pop);
    game.current = match;
    let stamps = 0;
    try { stamps = (Number(localStorage.getItem(progressKey)) || 0) & 15; } catch {}
    setBadges(stamps);
    box.showModal();
    screen.focus({ preventScroll:true });
    let frame = 0, then = performance.now(), elapsed = 0, carry = 0, previous = "";
    const loop = (now: number) => {
      const dt = Math.max(0, Math.min((now-then)/1000, .08));
      then = now;
      carry += dt;
      while (carry >= 1/120) {
        match.update(1/120);
        carry -= 1/120;
      }
      const { world, phase, online } = match;
      const { level, hearts, lights } = world;
      const signature = [phase, level, hearts, lights, online].join("/");
      if (signature !== previous) {
        previous = signature;
        setView({ phase, level, hearts, lights, online });
        if (phase === "won") {
          stamps |= (1 << level);
          setBadges(stamps);
          try { localStorage.setItem(progressKey, String(stamps)); } catch {}
        }
      }
      if (phase !== "paused") elapsed += dt;
      paint(ctx, match.frame(), reduced && phase!=="play" ? 0 : elapsed, phase !== "play" && phase !== "paused", phase === "won");
      for(let i=dust.length-1;i>=0;i--) {
        const d = dust[i];
        d.life-=dt;
        if(d.life<=0) { dust.splice(i,1); continue; }
        d.x+=d.vx*dt; d.y+=d.vy*dt; d.vy+=132*dt;
        ctx.fillStyle=d.color;
        ctx.fillRect(Math.round(d.x), Math.round(d.y),2,2);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const down = e.type === "keydown";
      const id = controls.findIndex(row => row.includes(e.code));
      if (id >= 0 && match.phase === "play") {
        e.preventDefault();
        const input = match.inputs[match.online ? side : id];
        input[actions[controls[id].indexOf(e.code)]] = down;
        if (down && !e.repeat) {
          unlock();
          // Preserve quick taps that fall between two animation frames.
          const p = match.world.players[match.online ? side : id];
          if (controls[id].indexOf(e.code)===2) p.buffer = .125;
        }
      }
      if (!down || e.repeat) return;
      if (e.code === "KeyP" || (e.code === "Space" && e.target === screen)) {
        e.preventDefault();
        match.act(match.phase === "paused" ? "resume" : "pause");
      }
      if (e.code === "KeyR" && (match.phase==="play" || match.phase==="paused")) match.act("restart");
      if (e.code === "Enter" && !(e.target instanceof HTMLButtonElement)) {
        if (match.phase === "menu") begin(false);
        else if (match.phase === "won") match.act("next");
      }
    };
    const release = () => {
      match.release();
      if (!match.online && match.phase==="play") match.act("pause");
    };
    const screenChange = () => setFull(document.fullscreenElement === box.firstElementChild);
    const goodbye = () => match.leave();
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", release);
    window.addEventListener("pagehide", goodbye);
    document.addEventListener("fullscreenchange", screenChange);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", release);
      window.removeEventListener("pagehide", goodbye);
      document.removeEventListener("fullscreenchange", screenChange);
      match.leave();
      chimes.close();
      box.close();
      game.current = null;
    };
  }, [side]);

  const change = (n: number) => game.current?.choose((level+n+stages.length)%stages.length);
  function exit() {
    if (menu) onClose();
    else game.current?.leave();
  }
  return (
    <dialog className="duo-dialog" ref={dialog} aria-label="奔向你 · 双人像素闯关"
      onCancel={e => { e.preventDefault(); if (playing) game.current?.act("pause"); else exit(); }}>
      <div className="duo-viewport"><div className="duo-shell">
        <header className="duo-top">
          <button type="button" onClick={exit} className="duo-back">
            <ArrowLeft size={18} />{menu ? "回到日常" : "选关"}
          </button>
          <div className="duo-level">
            {menu && <button aria-label="上一关" onClick={() => change(-1)}><ChevronLeft size={18}/></button>}
            <span>0{level+1} <i>/ 04</i></span>{stage.title}
            {menu && <button aria-label="下一关" onClick={() => change(1)}><ChevronRight size={18}/></button>}
          </div>
          <div className="duo-tools">
            {(playing || paused) && <>
              <button title="重玩本关 (R)" aria-label="重玩本关" onClick={() => game.current?.act("restart")}><RotateCcw size={17}/></button>
              <button title="暂停或继续 (P)" aria-label={paused ? "继续" : "暂停"}
                onClick={() => game.current?.act(paused ? "resume" : "pause")}>{paused ? <Play size={18}/> : <Pause size={18}/>}</button>
            </>}
            <button title="游戏音效" aria-label={muted ? "开启游戏音效" : "关闭游戏音效"} onClick={toggleSound}>
              {muted ? <VolumeX size={18}/> : <Volume2 size={18}/>}
            </button>
            <button className="duo-max" title="全屏" aria-label={full ? "退出全屏" : "全屏"}
              onClick={() => {
                if (full) void document.exitFullscreen().catch(()=>{});
                else void dialog.current?.firstElementChild?.requestFullscreen?.().catch(()=>{});
              }}>{full ? <Minimize size={17}/> : <Maximize size={17}/>}</button>
            {!menu && <button title="关闭游戏" aria-label="关闭游戏" onClick={onClose}><X size={19}/></button>}
          </div>
        </header>
        <div className="duo-screen">
          <canvas ref={canvas} width="480" height="270" tabIndex={-1} aria-label="双人闯关画面"/>
          {menu && <>
            <div className="duo-title"><div>OUR ATLAS</div><h1>奔向你</h1></div>
            <div className="duo-main-actions">
              <button className="duo-btn" onClick={() => begin(false)}><Keyboard/>同屏双人</button>
              <button className="duo-btn rose" onClick={() => begin(true)}><Wifi/>异地联机</button>
            </div>
          </>}
          {playing && <>
            <div className="duo-hud" aria-live="polite">
              <span aria-label={"收集爱心 " + view.hearts.toString(2).replaceAll("0","").length + "/" + stage.hearts.length}>
                {stage.hearts.map((_,i) => <i key={i} className={view.hearts & 1<<i ? "lit" : ""}/>)}
              </span>
              {hint(view)}
            </div>
          </>}
          {paused && <div className="duo-pause">
            <h2>休息一下</h2>
            <button className="duo-btn" onClick={() => game.current?.act("resume")}><Play/>继续闯关</button>
          </div>}
          {waiting && <>
            <div className="duo-message" aria-live="polite">
              <h2>{phase === "failed" ? "暂时连不上" : phase === "connecting" ? "正在连接…" : "等你来碰头"}</h2>
              <p>{phase==="failed" ? "请检查网络和登录状态" : "用另一个账号打开游戏，选择「异地联机」就能相见"}</p>
            </div>
            <div className="duo-main-actions">
              {phase==="failed" && <button className="duo-btn" onClick={() => begin(true)}>重试</button>}
              <button className="duo-btn rose" onClick={exit}>返回选关</button>
            </div>
          </>}
          {won && <>
            <div className="duo-message" aria-live="polite">
              <h2>{level===3 ? "终于抱到你啦！" : "碰头成功！"}</h2>
              <p>{stage.caption}</p>
            </div>
            <div className="duo-main-actions">
              <button className="duo-btn rose" onClick={exit}>返回选关</button>
              <button className="duo-btn" onClick={() => game.current?.act("next")}>
                {level===3 ? "再玩一轮" : "下一关"}<ArrowRight/>
              </button>
            </div>
          </>}
        </div>
        {menu && <nav className="duo-stages" aria-label="选择关卡">
          {stages.map((s,i) => <button key={s.title} aria-pressed={i===level} onClick={() => change(i-level)}>
            <span>{badges & 1<<i ? "♥" : "0"+(i+1)}</span>{s.title.split(" · ")[1]}
          </button>)}
        </nav>}
        <div className="duo-help">
          {online ? <><Guide id={side} online/><span><Wifi size={15}/> {waiting ? "1P 选关，双方自动会合" : "已联机 · 两组按键任选"}</span></> :
          <><Guide id={0} online={false}/><Guide id={1} online={false}/></>}
        </div>
        <p className="duo-note"><Gamepad2 size={15}/> {menu ? "收集全部爱心，两个人都站到信封下就能过关" : "P 暂停或继续　 R 重玩本关　 掉落后自动回来"}</p>
      </div></div>
    </dialog>
  );
}
