import { useEffect, useState } from "react";
import { Heart, Moon, Sun } from "lucide-react";

const places = [
  { name: "重庆", zone: "Asia/Shanghai" },
  { name: "旧金山", zone: "America/Los_Angeles" },
].map(({ name, zone }) => ({
  name,
  clock: new Intl.DateTimeFormat("zh-CN", {
    timeZone: zone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }),
}));

export default function TwoClocks() {
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    let timer: number;
    const tick = () => {
      const next = new Date();
      setNow(next);
      clearTimeout(timer);
      timer = window.setTimeout(tick, 60_000 - (next.getTime() % 60_000));
    };
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return (
    <div className="two-clocks">
      {places.map(({ name, clock }, i) => {
        const time = now && clock.format(now);
        const hour = Number(time?.slice(0, 2));
        const Icon = hour >= 6 && hour < 18 ? Sun : Moon;
        return (
          <span key={name}>
            {i === 1 && <Heart className="clock-heart" size={12} aria-hidden="true" />}
            <Icon size={15} strokeWidth={1.5} aria-hidden="true" />
            {name} <time dateTime={time}>{time || "––:––"}</time>
          </span>
        );
      })}
    </div>
  );
}
