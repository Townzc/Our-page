"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Crosshair, Globe2, Minus, Plus } from "lucide-react";
import Dialog from "./Dialog";
import { useShared } from "./useShared";
import type { Trip } from "./Trips";
import "./maps.css";

const TripAlbum = dynamic(() => import("./Album"));
type Position = { lat: number; lng: number };
type Point = { x: number; y: number };
type View = Point & { zoom: number };
type Memory = Position & {
  id: string;
  city: string;
  title: string;
  description: string;
  group?: string;
};
export type PrimaryCity = Position & { city: string; latin: string };
type Wish = {
  id: string;
  text: string;
  done: boolean;
  city?: string;
  lat?: number;
  lng?: number;
};
type LocatedWish = Wish & Position & { city: string };
type DateCity = Position & { city: string };
type AtlasCity = DateCity & { albums: Memory[]; hasDates: boolean };
type CityList =
  | { scope: "all" | "dates" }
  | { scope: "city"; city: string };
type Pin = Point & {
  key: string;
  name: string;
  wish?: LocatedWish;
  place?: AtlasCity;
};

const world = { x: 360, y: 150, zoom: 1 };
const primaryId = "primary-album";
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));
function hasLocation(wish: Wish): wish is LocatedWish {
  return (
    !wish.done &&
    !!wish.city?.trim() &&
    typeof wish.lat === "number" &&
    Number.isFinite(wish.lat) &&
    Math.abs(wish.lat) <= 90 &&
    typeof wish.lng === "number" &&
    Number.isFinite(wish.lng) &&
    Math.abs(wish.lng) <= 180
  );
}
function project(point: Position): Point {
  return { x: (point.lng + 180) * 2, y: clamp((84 - point.lat) * 2, 0, 300) };
}

function tripMemories(trip: Trip): Memory[] {
  if (!trip.footprint) return [];
  const visited = trip.footprint.visited?.map((s) => s.name).join("、");
  const description = [trip.note, visited && "一起去过 · " + visited]
    .filter(Boolean)
    .join("　");
  return [trip.footprint, ...(trip.extraFootprints ?? [])].map((p) => ({
    ...p,
    id: trip.id,
    title: trip.name,
    description,
  }));
}

function focusView(
  pins: Point[],
  width: number,
  height: number,
  unit: number,
): View {
  if (!pins.length) return world;
  const xs = pins.map((p) => p.x),
    ys = pins.map((p) => p.y);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...ys),
    bottom = Math.max(...ys);
  const zoom = clamp(
    Math.min(
      (width - 90) / (Math.max(1, right - left) * unit),
      (height - 100) / (Math.max(1, bottom - top) * unit),
    ),
    1,
    2.4,
  );
  if (zoom === 1) return world;
  return { x: (left + right) / 2, y: (top + bottom) / 2, zoom };
}

function labelPositions(pins: Pin[], width: number, height: number) {
  const used: { left: number; top: number; right: number; bottom: number }[] =
    [];
  const visible = pins.filter(
    (p) => p.x >= 0 && p.x <= width && p.y >= 5 && p.y <= height - 4,
  );
  return visible.map((p, index) => {
    const w = Math.min(
      136,
      20 +
        Array.from(p.name).reduce(
          (n, c) => n + (c.charCodeAt(0) > 255 ? 13 : 7),
          0,
        ),
    );
    const h = 27;
    const candidates = [
      { dx: 14, dy: -h - 15 },
      { dx: -w - 16, dy: -h - 4 },
      { dx: 15, dy: 11 },
      { dx: -w - 15, dy: 13 },
      { dx: -w / 2, dy: -h - 38 },
      { dx: -w / 2, dy: 32 },
    ];
    let best = { left: 0, top: 0, score: Infinity };
    for (let k = 0; k < candidates.length; k++) {
      const c = candidates[(k + (index % 3)) % candidates.length];
      const left = clamp(p.x + c.dx, 4, width - w - 4),
        top = clamp(p.y + c.dy, 4, height - h - 4);
      const overlap = used.reduce(
        (sum, r) =>
          sum +
          Math.max(
            0,
            Math.min(left + w + 5, r.right) - Math.max(left - 5, r.left),
          ) *
            Math.max(
              0,
              Math.min(top + h + 4, r.bottom) - Math.max(top - 4, r.top),
            ),
        0,
      );
      const dotsCovered = visible.filter(
        (other) =>
          other.x >= left - 5 &&
          other.x <= left + w + 5 &&
          other.y >= top - 5 &&
          other.y <= top + h + 5,
      ).length;
      const score = overlap + dotsCovered * 400 + k;
      if (score < best.score) best = { left, top, score };
    }
    used.push({
      left: best.left,
      top: best.top,
      right: best.left + w,
      bottom: best.top + h,
    });
    return {
      ...p,
      width: w,
      left: best.left,
      top: best.top,
      endX: clamp(p.x, best.left + 1, best.left + w - 1),
      endY: clamp(p.y, best.top + 1, best.top + h - 1),
    };
  });
}

export default function AtlasMap({
  onAlbum,
  onWish,
  onTripAlbum,
  onDateCity,
  dateCities = [],
  primary,
  initialTrips = [],
}: {
  onAlbum: () => void;
  onWish?: (id: string) => void;
  dateCities?: DateCity[];
  onDateCity?: (city: string) => void;
  primary?: PrimaryCity;
  initialTrips?: Trip[];
  onTripAlbum?: (
    trip: { id: string; title: string; description: string },
    group?: string,
  ) => void;
}) {
  const { value: trips } = useShared<Trip[]>("trips", initialTrips);
  const locatedWishes = useShared<Wish[]>("wishes", []).value.filter(
    hasLocation,
  );
  const memories: Memory[] = [
    ...(primary && !trips.some((trip) => trip.id === "primary" && trip.footprint)
      ? [{ ...primary, id: primaryId, title: "旅行相册", description: "" }]
      : []),
    ...trips.flatMap(tripMemories),
  ];
  const groups = new Map<string, AtlasCity>();
  for (const stop of dateCities) {
    const city = stop.city.trim();
    if (city && Number.isFinite(stop.lat) && Number.isFinite(stop.lng)) {
      groups.set(city, { ...stop, city, albums: [], hasDates: true });
    }
  }
  for (const memory of memories) {
    const city = memory.city.trim();
    const place = groups.get(city) ?? {
      city, lat: memory.lat, lng: memory.lng, albums: [], hasDates: false,
    };
    if (!place.albums.some((item) => item.id === memory.id)) {
      place.albums.push(memory);
    }
    groups.set(city, place);
  }
  const cities = Array.from(groups.values());
  const datingPlaces = cities.filter((place) => place.hasDates);
  const pins: Pin[] = [
    ...cities.map((place) => ({
      ...project(place),
      name: place.hasDates
        ? place.city + (place.albums.length ? " · 旅行与约会" : " · 约会")
        : place.city,
      place,
      key: "city:" + place.city,
    })),
    ...locatedWishes.map((wish) => ({
      ...project(wish),
      name: wish.city,
      wish,
      key: "wish:" + wish.id,
    })),
  ];
  const [choices, setChoices] = useState<CityList>(),
    [active, setActive] = useState<Memory>();
  const [wishList, setWishList] = useState<LocatedWish[]>();
  const openMemory = (item: Memory) => {
    setChoices(undefined);
    if (item.id === primaryId) onAlbum();
    else if (onTripAlbum) onTripAlbum(item, item.group);
    else setActive(item);
  };
  function openPin(pin: Pin) {
    if (pin.wish) {
      if (onWish) onWish(pin.wish.id);
      else setWishList([pin.wish]);
    } else if (pin.place) {
      const { city, albums, hasDates } = pin.place;
      if (hasDates && !albums.length && onDateCity) onDateCity(city);
      else if (!hasDates && albums.length === 1) openMemory(albums[0]);
      else setChoices({ scope: "city", city });
    }
  }

  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 800, height: 350 }),
    [manual, setManual] = useState<View | null>(world);
  const drag = useRef<{ x: number; y: number; start: View } | null>(null);
  useEffect(() => {
    if (!viewport.current) return;
    const update = () => {
      const el = viewport.current;
      if (el) setSize({ width: el.clientWidth, height: el.clientHeight });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(viewport.current);
    return () => observer.disconnect();
  }, []);
  const { width, height } = size;
  const unit = Math.max(0.05, Math.min(width / 720, (height - 42) / 300));
  const focus = focusView(pins, width, height, unit);
  function bounded(view: View): View {
    const scale = unit * view.zoom;
    const halfW = Math.min(360, width / (2 * scale));
    const halfH = Math.min(150, height / (2 * scale));
    return {
      x: clamp(view.x, halfW, 720 - halfW),
      y: clamp(view.y, halfH, 300 - halfH),
      zoom: view.zoom,
    };
  }
  const view = bounded(manual ?? focus),
    scale = unit * view.zoom;
  const left = width / 2 - view.x * scale,
    top = height / 2 - view.y * scale;
  const toScreen = (p: Point) => ({
    x: left + p.x * scale,
    y: top + p.y * scale,
  });
  const labels = labelPositions(
    pins.map((p) => ({ ...p, ...toScreen(p) })),
    width,
    height,
  );
  const routes = trips
    .filter((trip) => trip.footprint && trip.extraFootprints?.length)
    .map((trip) => {
      const points = tripMemories(trip).map(project).map(toScreen);
      return {
        id: trip.id,
        points: points.map((p) => p.x + "," + p.y).join(" "),
      };
    });
  function changeZoom(by: number) {
    const center = view.zoom === 1 && by > 1 ? focus : view;
    setManual(bounded({ ...center, zoom: clamp(view.zoom * by, 1, 8) }));
  }
  const listedCities =
    choices?.scope === "city"
      ? cities.filter((place) => place.city === choices.city)
      : choices?.scope === "dates" ? datingPlaces : cities;
  return (
    <section className="atlas-map" aria-label="我们去过的地方，世界地图">
      <div
        className="atlas-viewport"
        ref={viewport}
        tabIndex={0}
        aria-label="足迹地图，使用方向键平移，加减键缩放"
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          const delta: Record<string, [number, number]> = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
          };
          if (delta[e.key]) {
            e.preventDefault();
            setManual(
              bounded({
                ...view,
                x: view.x + (delta[e.key][0] * 50) / scale,
                y: view.y + (delta[e.key][1] * 50) / scale,
              }),
            );
          } else if (["+", "=", "-"].includes(e.key)) {
            e.preventDefault();
            changeZoom(e.key === "-" ? 1 / 1.5 : 1.5);
          }
        }}
        onPointerDown={(e) => {
          if (
            view.zoom === 1 ||
            (e.target as HTMLElement).closest("button") ||
            e.button !== 0
          )
            return;
          drag.current = { x: e.clientX, y: e.clientY, start: view };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d)
            setManual(
              bounded({
                ...d.start,
                x: d.start.x - (e.clientX - d.x) / scale,
                y: d.start.y - (e.clientY - d.y) / scale,
              }),
            );
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        style={{
          touchAction: view.zoom > 1 ? "none" : "pan-y",
          cursor: view.zoom > 1 ? "grab" : "auto",
        }}
      >
        <div
          aria-hidden="true"
          className="atlas-paper"
          style={{ left, top, width: 720 * scale, height: 300 * scale }}
        >
          <img
            src="/map/world.svg"
            className="atlas-continents"
            alt=""
            draggable={false}
          />
          <div className="atlas-graticule" />
        </div>
        {[
          { name: "Pacific Ocean", lat: -12, lng: -134 },
          { name: "Atlantic Ocean", lat: 5, lng: -35 },
          { name: "Indian Ocean", lat: -29, lng: 70 },
        ].map((o) => {
          const p = toScreen(project(o));
          return (
            <span
              aria-hidden="true"
              key={o.name}
              className="atlas-ocean-label"
              style={{ left: p.x, top: p.y }}
            >
              {o.name}
            </span>
          );
        })}
        <svg
          className="atlas-leaders"
          width="100%"
          height="100%"
          aria-hidden="true"
        >
          {routes.map((route) => (
            <polyline
              key={route.id}
              points={route.points}
              className="atlas-route"
            />
          ))}
          {labels.map((p) => (
            <line key={p.key} x1={p.x} y1={p.y} x2={p.endX} y2={p.endY} />
          ))}
        </svg>
        {labels.map((p) => (
          <div
            key={p.key}
            className={
              "atlas-mark" +
              (p.wish ? " wish-mark" : p.place?.hasDates ? " date-mark" : "")
            }
          >
            <span
              className="atlas-dot"
              style={{ left: p.x, top: p.y }}
              aria-hidden="true"
            />
            <button
              type="button"
              className="atlas-pin-target"
              tabIndex={-1}
              style={{ left: p.x, top: p.y }}
              aria-label={
                p.wish ? "选择愿望坐标 " + p.name : "选择城市坐标 " + p.name
              }
              onClick={() => openPin(p)}
            />
            <button
              type="button"
              className="atlas-city"
              style={{ left: p.left, top: p.top, width: p.width }}
              aria-label={
                p.wish
                  ? "查看愿望：" + p.wish.text
                  : p.place?.hasDates
                    ? "查看" + p.place.city + (p.place.albums.length ? "的旅行与约会" : "的约会")
                    : "打开" + p.name + "的旅行相册"
              }
              onClick={() => openPin(p)}
            >
              {p.name}
            </button>
          </div>
        ))}
      </div>
      <div className="atlas-legend-bar">
        <button
          type="button"
          className="atlas-legend"
          disabled={!groups.size}
          onClick={() => setChoices({ scope: "all" })}
        >
          <i />
          已点亮 {groups.size} 座城市
        </button>
        {datingPlaces.length > 0 && (
          <button
            type="button"
            className="atlas-legend atlas-dates-legend"
            onClick={() => setChoices({ scope: "dates" })}
          >
            <i />
            约会城市 {datingPlaces.length} 座
          </button>
        )}
        {locatedWishes.length > 0 && (
          <button
            type="button"
            className="atlas-wishes-legend"
            onClick={() => setWishList(locatedWishes)}
          >
            <i />
            想去 {locatedWishes.length} 处
          </button>
        )}
      </div>
      <div className="atlas-north" aria-hidden="true">
        <span>N</span>
        <svg width="18" height="24" viewBox="0 0 18 24">
          <path d="M9 1 15 21 9 16Z" fill="#778c94" />
          <path d="M9 1 3 21 9 16Z" fill="#ddd0ad" />
        </svg>
      </div>
      <div className="atlas-zoom">
        <button
          type="button"
          title="查看世界地图"
          aria-label="查看世界地图"
          onClick={() => setManual(world)}
        >
          <Globe2 size={16} />
        </button>
        <button
          type="button"
          title="聚焦我们的足迹"
          aria-label="聚焦我们的足迹"
          onClick={() => setManual(null)}
        >
          <Crosshair size={16} />
        </button>
        <button
          type="button"
          aria-label="放大地图"
          disabled={view.zoom >= 8}
          onClick={() => changeZoom(1.5)}
        >
          <Plus size={16} />
        </button>
        <button
          type="button"
          aria-label="缩小地图"
          disabled={view.zoom <= 1}
          onClick={() => changeZoom(1 / 1.5)}
        >
          <Minus size={16} />
        </button>
      </div>
      {choices && (
        <Dialog
          title={
            choices.scope === "city"
              ? choices.city
              : choices.scope === "dates" ? "我们的约会城市" : "已点亮的城市"
          }
          onClose={() => setChoices(undefined)}
        >
          <div className="atlas-group">
            {listedCities.map((place) => (
              <div key={place.city}>
                {place.hasDates &&
                  (onDateCity ? (
                    <button
                      type="button"
                      onClick={() => {
                        setChoices(undefined);
                        onDateCity(place.city);
                      }}
                    >
                      {place.city} · 约会记录
                    </button>
                  ) : (
                    <p>{place.city} · 约会城市</p>
                  ))}
                {choices.scope !== "dates" &&
                  place.albums.map((m) => (
                    <button key={m.id} type="button" onClick={() => openMemory(m)}>
                      {place.city} · {m.title}
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </Dialog>
      )}
      {wishList && (
        <Dialog title="想一起去的地方" onClose={() => setWishList(undefined)}>
          <div className="atlas-group">
            {wishList.map((w) =>
              onWish ? (
                <button
                  key={w.id}
                  onClick={() => {
                    setWishList(undefined);
                    onWish(w.id);
                  }}
                >
                  {w.city} · {w.text}
                </button>
              ) : (
                <p key={w.id}>
                  {w.city} · {w.text}
                </p>
              ),
            )}
          </div>
        </Dialog>
      )}
      {active && (
        <TripAlbum
          tripAlbum={active}
          initialGroup={active.group}
          onClose={() => setActive(undefined)}
        />
      )}
    </section>
  );
}
