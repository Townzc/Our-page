"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Crosshair, Globe2, Minus, Plus } from "lucide-react";
import Dialog from "./Dialog";
import { useShared } from "./useShared";
import type { Trip } from "./Trips";
import { hasWishLocation, type LocatedWish, type Wish } from "@/lib/wish";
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
type DateCity = Position & { city: string; cityId?: string; region?: string; country?: string };
type AtlasCity = DateCity & {
  key: string;
  albums: Memory[];
  wishes: LocatedWish[];
  plans: Trip[];
  hasDates: boolean;
};
type CityList =
  | { scope: "visited" | "planned" | "dates" }
  | { scope: "city"; key: string };
type Pin = Point & { key: string; name: string; place: AtlasCity; visited: boolean };

const world = { x: 360, y: 150, zoom: 1 };
const primaryId = "primary-album";
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));
function sameCity(a: DateCity, b: DateCity) {
  if (a.cityId && b.cityId) return a.cityId === b.cityId;
  // Imported albums predate the city index and can use slightly different centers.
  const normalize = (s: string) => s.normalize("NFKC").trim().toLowerCase().replace(/(\p{Script=Han})市$/u, "$1");
  return normalize(a.city) === normalize(b.city)
    && Math.abs(a.lat - b.lat) < 0.35 && Math.abs(a.lng - b.lng) < 0.35;
}
function isVisited(place: AtlasCity) {
  return place.hasDates || place.albums.length > 0 || place.wishes.some(wish => wish.done);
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
  onTripPlan,
  onDateCity,
  dateCities = [],
  primary,
  initialTrips = [],
  focusWishId,
  focusRequest,
  onVisitedCount,
}: {
  onAlbum: () => void;
  onWish?: (id: string) => void;
  dateCities?: DateCity[];
  onDateCity?: (city: string) => void;
  primary?: PrimaryCity;
  initialTrips?: Trip[];
  focusWishId?: string;
  focusRequest?: number;
  onVisitedCount?: (count: number) => void;
  onTripPlan?: (id: string) => void;
  onTripAlbum?: (
    trip: { id: string; title: string; description: string },
    group?: string,
  ) => void;
}) {
  const { value: trips, ready: tripsReady } = useShared<Trip[]>("trips", initialTrips);
  const wishes = useShared<Wish[]>("wishes", []);
  const memories: Memory[] = [
    ...(primary && !trips.some((trip) => trip.id === "primary" && trip.footprint)
      ? [{ ...primary, id: primaryId, title: "旅行相册", description: "" }]
      : []),
    ...trips.flatMap(tripMemories),
  ];
  const cities: AtlasCity[] = [];
  function cityFor(point: DateCity) {
    const existing = cities.find(city => sameCity(city, point));
    if (existing) {
      existing.cityId ??= point.cityId;
      existing.region ??= point.region;
      existing.country ??= point.country;
      return existing;
    }
    const { city, lat, lng, cityId, region, country } = point;
    const place: AtlasCity = {
      city, lat, lng, cityId, region, country, key: cityId || [city, lat, lng].join("|"),
      albums: [], wishes: [], plans: [], hasDates: false,
    };
    cities.push(place);
    return place;
  }
  for (const stop of dateCities) {
    if (stop.city.trim() && Number.isFinite(stop.lat) && Number.isFinite(stop.lng))
      cityFor(stop).hasDates = true;
  }
  for (const memory of memories) {
    const place = cityFor(memory);
    if (!place.albums.some((item) => item.id === memory.id)) place.albums.push(memory);
  }
  for (const trip of trips) {
    if (!trip.destination) continue;
    const place = cityFor(trip.destination);
    if (!place.albums.some(item => item.id === trip.id)) place.plans.push(trip);
  }
  for (const wish of wishes.value.filter(hasWishLocation)) cityFor(wish).wishes.push(wish);
  const visitedPlaces = cities.filter(isVisited);
  const plannedPlaces = cities.filter(place => !isVisited(place));
  const datingPlaces = cities.filter(place => place.hasDates);
  const visitedCount = visitedPlaces.length;
  useEffect(() => {
    if (wishes.ready && tripsReady) onVisitedCount?.(visitedCount);
  }, [wishes.ready, tripsReady, visitedCount, onVisitedCount]);
  const cityNames = new Set<string>();
  const sharedNames = new Set<string>();
  for (const place of cities) {
    if (cityNames.has(place.city)) sharedNames.add(place.city);
    else cityNames.add(place.city);
  }
  const pins: Pin[] = cities.map((place) => ({
    ...project(place), key: place.key, place, visited: isVisited(place),
    name: place.hasDates
      ? place.city + (place.albums.length ? " · 旅行与约会" : " · 约会")
      : [place.city, sharedNames.has(place.city) && (place.region || place.country)].filter(Boolean).join(" · "),
  }));
  const [choices, setChoices] = useState<CityList>(),
    [active, setActive] = useState<Memory>();
  const openMemory = (item: Memory) => {
    setChoices(undefined);
    if (item.id === primaryId) onAlbum();
    else if (onTripAlbum) onTripAlbum(item, item.group);
    else setActive(item);
  };
  function openPin(pin: Pin) {
    const { key, city, albums, hasDates, wishes, plans } = pin.place;
    const entries = plans.length + wishes.length + albums.length + Number(hasDates);
    if (entries === 1) {
      if (plans.length && onTripPlan) return onTripPlan(plans[0].id);
      if (wishes.length && onWish) return onWish(wishes[0].id);
      if (hasDates && onDateCity) return onDateCity(city);
      if (albums.length) return openMemory(albums[0]);
    }
    setChoices({ scope: "city", key });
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
  const focused = focusWishId && pins.find(pin => pin.place.wishes.some(wish => wish.id === focusWishId));
  const focusX = focused ? focused.x : undefined, focusY = focused ? focused.y : undefined;
  useEffect(() => {
    if (focusX === undefined || focusY === undefined) return;
    setManual({ x: focusX, y: focusY, zoom: 3 });
    viewport.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [focusWishId, focusRequest, focusX, focusY]);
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
      ? cities.filter((place) => place.key === choices.key)
      : choices?.scope === "dates" ? datingPlaces
        : choices?.scope === "planned" ? plannedPlaces : visitedPlaces;
  return (
    <section className="atlas-map" aria-label="想去和去过的城市，世界地图">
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
            <line key={p.key} className={p.visited ? undefined : "planned-leader"} x1={p.x} y1={p.y} x2={p.endX} y2={p.endY} />
          ))}
        </svg>
        {labels.map((p) => (
          <div
            key={p.key}
            data-status={p.visited ? "visited" : "planned"}
            className={"atlas-mark" + (p.visited ? "" : " wish-mark")}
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
              aria-label={"选择城市 " + p.name}
              onClick={() => openPin(p)}
            />
            <button
              type="button"
              className="atlas-city"
              style={{ left: p.left, top: p.top, width: p.width }}
              aria-label={(p.visited ? "去过的城市：" : "想去的城市：") + p.name}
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
          disabled={!visitedCount}
          onClick={() => setChoices({ scope: "visited" })}
        >
          <i />
          已点亮 {visitedCount} 座城市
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
        {plannedPlaces.length > 0 && (
          <button
            type="button"
            className="atlas-wishes-legend"
            onClick={() => setChoices({ scope: "planned" })}
          >
            <i />
            想去 {plannedPlaces.length} 座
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
              ? listedCities[0]?.city ?? "城市"
              : choices.scope === "dates" ? "我们的约会城市"
                : choices.scope === "planned" ? "想一起去的城市" : "已点亮的城市"
          }
          onClose={() => setChoices(undefined)}
        >
          <div className="atlas-group">
            {listedCities.map((place) => (
              <div key={place.key}>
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
                {choices.scope !== "dates" && place.plans.map(trip => (
                  onTripPlan ? (
                    <button key={trip.id} type="button" onClick={() => {
                      setChoices(undefined);
                      onTripPlan(trip.id);
                    }}>
                      {place.city} · {trip.name} · 旅行计划
                    </button>
                  ) : <p key={trip.id}>{place.city} · {trip.name} · 旅行计划</p>
                ))}
                {choices.scope !== "dates" && place.wishes.map(wish => {
                  const label = (wish.done ? "已去过" : "想去") + " · " + place.city
                    + (wish.text !== place.city ? " · " + wish.text : "");
                  return onWish ? (
                    <button key={wish.id} type="button" onClick={() => {
                      setChoices(undefined);
                      onWish(wish.id);
                    }}>{label}</button>
                  ) : <p key={wish.id}>{label}</p>;
                })}
              </div>
            ))}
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
