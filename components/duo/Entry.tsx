"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { drawSprite } from "./sprites";

export default function DuoEntry() {
  const preview = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = preview.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 69, 38);
    drawSprite(ctx, 0, 16, 37, 1, "idle", 0);
    drawSprite(ctx, 1, 53, 37, -1, "idle", 0);
    ctx.fillStyle = "#f17287";
    [3,9,9,7,5,3,1].forEach((width, i) => {
      ctx.fillRect(34 - (width-1)/2 - (i ? 0 : 2), 2+i, width, 1);
      if (!i) ctx.fillRect(35,2,3,1);
    });
  }, []);
  return (
    <a href="#today/duo" className="duo-entry">
      <canvas width={69} height={38} aria-hidden="true" ref={preview} />
      <span><strong>奔向你</strong><small>双人像素闯关 · 6 章 18 站 · 同屏或异地联机</small></span>
      <ArrowRight size={19} aria-hidden="true" />
    </a>
  );
}
