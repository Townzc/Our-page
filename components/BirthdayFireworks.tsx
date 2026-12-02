"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { Sparkles, X } from "lucide-react";
import { birthdayShowSeconds } from "../lib/birthday-song";
import "./birthday-fireworks.css";

const tau = Math.PI * 2;
const between = (low: number, high: number) => low + Math.random() * (high - low);
const clamp = (value: number) => Math.max(0, Math.min(1, value));

const blessings = [
  ["生日快乐，小宝", "今晚的烟花，都为你而开。"],
  ["天天开心", "想起你笑起来的样子，我也会笑。"],
  ["平安健康", "我们还要牵着手，去好多地方。"],
  ["愿你心想事成", "想做的事，就慢慢去试吧。"],
  ["岁岁都爱你", "下一个生日，也想陪你许愿。"],
];
const wishInterval = birthdayShowSeconds / blessings.length;

const palettes = [
  ["#e7a45d", "#ffe2a0", "#fff2cf"],
  ["#f184a7", "#ffc5d6", "#ffe6be"],
  ["#89a5ff", "#cfc3ff", "#fff0d7"],
  ["#67c5bf", "#b5f2d8", "#fff3c6"],
  ["#dc7976", "#ffc09a", "#ffebbc"],
];

// Cross the entire sky rather than collecting every shell around the greeting.
const positions = [
  [.22, .25], [.79, .36], [.39, .64], [.68, .16], [.12, .50],
  [.86, .65], [.43, .32], [.23, .75], [.83, .21], [.57, .57],
  [.12, .19], [.67, .70], [.35, .48], [.88, .46], [.50, .18],
];

type Star = { x: number; y: number; speed: number; seed: number };
type Ring = { color: string; stars: Star[]; radius: number };
type Shell = {
  x: number; y: number; at: number; lifetime: number; drift: number;
  willow: boolean; rings: Ring[]; glow: string;
};

function makeShell(x: number, y: number, at: number, n: number, small: boolean): Shell {
  const willow = n % 4 === 0;
  const ringShape = n % 4 === 2;
  const colors = willow ? palettes[0] : palettes[n % palettes.length];
  const scale = between(.82, 1.28);
  const rings = colors.map((color, layer) => {
    const stars: Star[] = [];
    const count = (small ? [69, 45, 25] : [86, 57, 36])[layer];
    const rotation = between(0, tau);
    for (let i = 0; i < count; i++) {
      // Project a sphere of sparks, or a tilted ring with a second, smaller core.
      const angle = rotation + (ringShape ? i * tau / count : i * 2.399963);
      const radius = ringShape ? 1 : Math.sqrt(1 - ((2 * i + 1) / count - 1) ** 2);
      const speed = between(.86, 1.1);
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius * (ringShape ? .67 : 1);
      stars.push({ x: px, y: py + (ringShape ? px * .24 : 0), speed, seed: Math.random() });
    }
    return { color, radius: scale * [1, .79, .48][layer], stars };
  });
  return {
    x, y, at, rings, willow, drift: between(-.055, .055),
    glow: colors[0], lifetime: willow ? 2.35 : between(1.65, 2.1),
  };
}

function renderSky(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  let width = 0, height = 0, radius = 0;
  let shells: Shell[] = [];
  let next = 0, sequence = 0, lastTap = -1;
  const stars = Array.from({ length: 85 }, () => ({
    x: Math.random(), y: Math.random(), r: between(.45, 1.1), phase: between(0, tau),
  }));

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.65);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    radius = Math.min(width * .33, height * .25, 270);
  }

  function burst(x: number, y: number, time: number) {
    if (time - lastTap < .19 || shells.length >= 16) return;
    lastTap = time;
    shells.push(makeShell(clamp(x / width), clamp(y / height), time - .05, ++sequence, width < 650));
  }

  function draw(time: number, reduced: boolean) {
    if (!ctx || width < 1 || height < 1) return;
    const compact = width < 650;
    const launch = reduced ? 0 : .48;
    if (time >= next) {
      const slot = sequence++;
      const [x, y] = positions[slot % positions.length];
      // Begin with a pair already opening so the first frame is a celebration.
      const impact = slot < 2 ? time - .27 : time + launch;
      shells.push(makeShell(x + between(-.024, .024), y, impact, slot, compact));
      if (slot === 0) shells.push(makeShell(.81, .54, time - .44, 3, compact));
      next = time + (reduced ? .83 : compact ? .37 : .30);
    }
    shells = shells.filter(s => time - s.at <= s.lifetime);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#ffeed4";
    for (const star of stars) {
      ctx.globalAlpha = .25 + .15 * Math.sin(time * .65 + star.phase);
      ctx.fillRect(star.x * width, star.y * height, star.r, star.r);
    }
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const shell of shells) {
      const age = time - shell.at;
      const ox = shell.x * width, oy = shell.y * height;
      if (age < 0) {
        const progress = clamp(1 + age / launch);
        const startY = height * 1.02;
        const pos = (p: number) => ({
          x: ox - width * shell.drift * (1 - p),
          y: oy + (startY - oy) * (1 - p) ** 1.4,
        });
        const here = pos(progress), tail = pos(Math.max(0, progress - .13));
        ctx.globalAlpha = .8 * progress;
        const streak = ctx.createLinearGradient(tail.x, tail.y, here.x, here.y);
        streak.addColorStop(0, "transparent");
        streak.addColorStop(1, "#ffe4a9");
        ctx.strokeStyle = streak;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(here.x, here.y);
        ctx.stroke();
        ctx.fillStyle = "#fff2d5";
        ctx.fillRect(here.x - 1.2, here.y - 1.2, 2.4, 2.4);
        continue;
      }

      const progress = age / shell.lifetime;
      const opacity = reduced ? Math.sin(Math.PI * clamp(progress)) * .72 : Math.sin((1 - clamp(progress)) * Math.PI * .5);
      const movement = reduced ? .65 : age;
      // Long-exposure ribbons retain the sweep of a willow even as its stars slow down.
      const exposure = shell.willow ? .60 : .34;
      const tail = Math.max(0, movement - exposure);
      const middle = (movement + tail) * .5;
      const midTravel = (1 - Math.exp(-middle * 2.4)) * radius;
      const travel = (1 - Math.exp(-movement * 2.4)) * radius;
      const past = (1 - Math.exp(-tail * 2.4)) * radius;
      const gravity = shell.willow ? .18 : .095;
      const drop = movement ** 2 * radius * gravity;
      const lastDrop = tail ** 2 * radius * gravity;
      const midDrop = middle ** 2 * radius * gravity;

      // A localized halo lights the smoke behind each shell without flashing the whole sky.
      const glowSize = radius * (.32 + .58 * Math.min(movement, 1));
      const haze = ctx.createRadialGradient(ox, oy, 0, ox, oy, glowSize);
      haze.addColorStop(0, shell.glow);
      haze.addColorStop(1, "transparent");
      ctx.globalAlpha = opacity * (reduced ? .09 : .15);
      ctx.fillStyle = haze;
      ctx.fillRect(ox - glowSize, oy - glowSize, glowSize * 2, glowSize * 2);

      for (const ring of shell.rings) {
        ctx.globalAlpha = opacity;
        ctx.strokeStyle = ring.color;
        ctx.fillStyle = ring.color;
        ctx.lineWidth = compact ? 1.0 : 1.26;
        ctx.beginPath();
        for (const star of ring.stars) {
          const dx = star.x * star.speed * ring.radius;
          const dy = star.y * star.speed * ring.radius;
          const sway = shell.drift * radius;
          const x = ox + dx * travel + sway * movement;
          const y = oy + dy * travel + drop;
          const tx = ox + dx * past + sway * tail;
          const ty = oy + dy * past + lastDrop;
          ctx.moveTo(tx, ty);
          const midX = ox + dx * midTravel + sway * middle;
          const midY = oy + dy * midTravel + midDrop;
          ctx.quadraticCurveTo(2 * midX - .5 * (tx + x), 2 * midY - .5 * (ty + y), x, y);
          const glint = 1.2 + star.seed * 1.25;
          ctx.fillRect(x - glint / 2, y - glint / 2, glint, glint);
          if (shell.willow && star.seed > .32) {
            ctx.fillRect(tx - (x - tx) * .15, ty - (y - ty) * .22, 1.2, 1.2);
            ctx.fillRect(tx - (x - tx) * .44, ty - (y - ty) * .46, .9, .9);
          }
        }
        ctx.stroke();
        ctx.lineWidth = compact ? 3 : 3.6;
        ctx.globalAlpha = opacity * .14;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  return { resize, draw, burst };
}

export default function BirthdayFireworks({ onFinish }: { onFinish: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const addBurst = useRef<(x: number, y: number) => void>(() => {});
  const latestFinish = useRef(onFinish);
  latestFinish.current = onFinish;

  useEffect(() => {
    const stage = dialog.current, surface = canvas.current;
    if (!stage || !surface) return;
    stage.showModal();
    stage.focus({ preventScroll: true });
    const sky = renderSky(surface);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const resize = new ResizeObserver(() => sky.resize());
    resize.observe(surface);
    sky.resize();
    let elapsed = 0, previous = performance.now(), lastDraw = -1, frame = 0;
    addBurst.current = (x, y) => {
      const rect = surface.getBoundingClientRect();
      sky.burst(x - rect.left, y - rect.top, elapsed);
    };
    function paint(now: number) {
      elapsed += Math.max(0, now - previous) / 1000;
      previous = now;
      if (elapsed >= birthdayShowSeconds) {
        latestFinish.current();
        return;
      }
      if (elapsed - lastDraw >= (reduced.matches ? 1 / 18 : 1 / 45)) {
        sky.draw(elapsed, reduced.matches);
        lastDraw = elapsed;
      }
      if (elapsed >= birthdayShowSeconds - .55) stage!.dataset.leaving = "true";
      frame = requestAnimationFrame(paint);
    }
    function visibility() {
      cancelAnimationFrame(frame);
      stage!.dataset.paused = String(document.hidden);
      if (!document.hidden) {
        previous = performance.now();
        frame = requestAnimationFrame(paint);
      }
    }
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      resize.disconnect();
      cancelAnimationFrame(frame);
      stage.close();
    };
  }, []);

  return (
    <dialog className="birthday-night" ref={dialog} tabIndex={-1}
      aria-label="生日烟花和祝福" aria-describedby="birthday-night-description"
      onCancel={event => { event.preventDefault(); event.stopPropagation(); onFinish(); }}>
      <canvas className="birthday-night-sky" ref={canvas} aria-hidden="true"
        onPointerDown={event => addBurst.current(event.clientX, event.clientY)} />
      <button className="birthday-night-close" type="button" aria-label="结束烟花" onClick={onFinish}>
        <X size={19} strokeWidth={1.4} />
      </button>
      <span id="birthday-night-description" className="birthday-night-sr">
        {blessings.map(([title, line]) => title + "。" + line).join(" ")}
      </span>
      <div className="birthday-night-wishes" aria-hidden="true"
        style={{ "--wish-duration": (wishInterval + .25) + "s" } as CSSProperties}>
        {blessings.map(([title, line], i) => (
          <div className="birthday-night-wish" key={title} style={{ "--wish-delay": (i * wishInterval - .22) + "s" } as CSSProperties}>
            <strong>{title}</strong><span>{line}</span>
          </div>
        ))}
      </div>
      <button className="birthday-night-encore" type="button" onClick={() => {
        const rect = canvas.current?.getBoundingClientRect();
        if (rect) addBurst.current(rect.left + rect.width * between(.18, .82), rect.top + rect.height * between(.2, .65));
      }}><Sparkles size={14} strokeWidth={1.5} /> 再放一束</button>
    </dialog>
  );
}
