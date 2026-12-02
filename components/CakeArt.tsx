"use client";

import "./cake-art.css";

export default function CakeArt({
  lit,
  onExtinguish,
}: {
  lit: boolean;
  onExtinguish: () => void;
}) {
  return (
    <button
      type="button"
      className="cake-portrait"
      data-lit={lit}
      aria-label={lit ? "轻点熄灭蜡烛" : "已吹灭蜡烛的草莓生日蛋糕"}
      disabled={!lit}
      onClick={onExtinguish}
    >
      <img
        className="cake-portrait-illustration"
        src="/birthday/strawberry-cake-illustrated.webp"
        alt=""
        width={1200}
        height={900}
        fetchPriority="high"
        draggable={false}
      />
      <span aria-hidden="true" className="cake-portrait-light" />
      {["rose", "pearl", "gold"].map((color) => (
        <span key={color} aria-hidden="true" className={`cake-taper cake-taper-${color}`}>
          <span className="cake-taper-wax" />
          <span className="cake-taper-wick" />
          <span className="cake-taper-flame" />
          {lit ? null : <span className="cake-taper-smoke" />}
        </span>
      ))}
    </button>
  );
}
