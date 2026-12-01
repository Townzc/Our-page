"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Dialog from "./Dialog";
import { useShared } from "./useShared";
import type { Trip } from "./Trips";
import "./maps.css";
const TripAlbum = dynamic(() => import("./Album"));
type Memory = {
  id: string;
  city: string;
  title: string;
  description: string;
  lat: number;
  lng: number;
};
export type PrimaryCity = {
  city: string;
  latin: string;
  lat: number;
  lng: number;
};
type Wish = {
  id: string;
  text: string;
  done: boolean;
  city?: string;
  lat?: number;
  lng?: number;
};
type LocatedWish = Wish & { city: string; lat: number; lng: number };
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
const primaryId = "primary-album";
function project({ lat, lng }: { lat: number; lng: number }) {
  return {
    x: (lng + 180) / 360,
    y: Math.min(0.96, Math.max(0.04, (84 - lat) / 150)),
  };
}
export default function AtlasMap({
  onAlbum,
  onWish,
  primary,
}: {
  onAlbum: () => void;
  onWish?: (id: string) => void;
  primary?: PrimaryCity;
}) {
  const locatedWishes = useShared<Wish[]>("wishes", []).value.filter(
    hasLocation,
  );
  const [wishList, setWishList] = useState<LocatedWish[]>();
  const openWish = (wish: LocatedWish) => {
    if (onWish) {
      setWishList(undefined);
      onWish(wish.id);
    } else setWishList([wish]);
  };
  const [saved, setSaved] = useState<Memory[]>([]);
  const memories: Memory[] = primary
    ? [
        { ...primary, id: primaryId, title: "旅行相册", description: "" },
        ...saved,
      ]
    : saved;
  const origin = memories.length ? project(memories[0]) : { x: 0.5, y: 0.5 };
  const [choices, setChoices] = useState<Memory[]>();
  const [activeAlbum, setActiveAlbum] = useState<Memory>();
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const controller = new AbortController();
    let seen = -1;
    async function refresh() {
      try {
        const response = await fetch("/api/state?key=trips", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const snapshot: { value: Trip[] | null; revision: number } =
          await response.json();
        if (controller.signal.aborted || snapshot.revision < seen) return;
        seen = snapshot.revision;
        setSaved(
          (snapshot.value ?? []).flatMap((trip) =>
            trip.footprint
              ? [
                  {
                    ...trip.footprint,
                    id: trip.id,
                    title: trip.name,
                    description: [
                      trip.note,
                      trip.footprint.visited?.length
                        ? "一起去过 · " +
                          trip.footprint.visited
                            .map((stop) => stop.name)
                            .join("、")
                        : "",
                    ]
                      .filter(Boolean)
                      .join("　"),
                  },
                ]
              : [],
          ),
        );
      } catch {
        /* Keep the last available locations when the service is offline. */
      }
    }
    void refresh();
    window.addEventListener("our-page-trips-saved", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      window.removeEventListener("our-page-trips-saved", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  function openMemory(memory: Memory) {
    setChoices(undefined);
    if (memory.id === primaryId) onAlbum();
    else setActiveAlbum(memory);
  }
  const cityGroups = new Map<string, Memory[]>();
  for (const memory of memories) {
    const group = cityGroups.get(memory.city) || [];
    group.push(memory);
    cityGroups.set(memory.city, group);
  }
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const changeZoom = (amount: number) => {
    const next = Math.max(1, Math.min(3, zoom + amount));
    setZoom(next);
    if (next === 1) setOffset({ x: 0, y: 0 });
  };

  return (
    <section className="atlas-map" aria-label="我们去过的地方，世界地图">
      <div
        className="atlas-viewport"
        onPointerDown={(event) => {
          if (zoom === 1 || (event.target as HTMLElement).closest("button"))
            return;
          drag.current = {
            x: event.clientX,
            y: event.clientY,
            left: offset.x,
            top: offset.y,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (!start) return;
          const maxX = event.currentTarget.clientWidth * (zoom - 1);
          const maxY = event.currentTarget.clientHeight * (zoom - 1);
          setOffset({
            x: Math.max(
              -maxX * (1 - origin.x),
              Math.min(maxX * origin.x, start.left + event.clientX - start.x),
            ),
            y: Math.max(
              -maxY * (1 - origin.y),
              Math.min(maxY * origin.y, start.top + event.clientY - start.y),
            ),
          });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        style={{
          touchAction: zoom > 1 ? "none" : "pan-y",
          cursor: zoom > 1 ? "grab" : "auto",
        }}
      >
        <div
          className="atlas-paper"
          style={{
            transformOrigin: `${origin.x * 100}% ${origin.y * 100}%`,
            transform: `translate(${offset.x}px, calc(-50% + ${offset.y}px)) scale(${zoom})`,
          }}
        >
          <img
            className="atlas-continents"
            src="/map/world.svg"
            alt=""
            draggable={false}
          />
          <span className="atlas-ocean atlantic" aria-hidden="true">
            Atlantic Ocean
          </span>
          <span className="atlas-ocean pacific" aria-hidden="true">
            Pacific Ocean
          </span>
          <span className="atlas-ocean indian" aria-hidden="true">
            Indian Ocean
          </span>
          {locatedWishes.map((wish) => {
            const position = project(wish);
            const adjacent = memories.some(
              (memory) =>
                Math.abs(memory.lat - wish.lat) < 1 &&
                Math.abs(memory.lng - wish.lng) < 1,
            );
            return (
              <button
                className="atlas-city atlas-wish"
                key={wish.id}
                style={{
                  left: `${position.x * 100}%`,
                  top: `${position.y * 100}%`,
                  transform: `scale(${1 / zoom}) translateX(${adjacent ? 24 : 0}px)`,
                }}
                onClick={() => openWish(wish)}
                aria-label={`查看愿望：${wish.text}`}
              >
                <i aria-hidden="true" />
                <span>
                  {wish.city} <em aria-hidden="true">♡</em>
                </span>
              </button>
            );
          })}
          {Array.from(cityGroups).map(([city, locations]) => {
            const first = locations[0];
            const position = project(first);
            return (
              <button
                key={city}
                className="atlas-city"
                style={{
                  left: `${position.x * 100}%`,
                  top: `${position.y * 100}%`,
                  transform: `scale(${1 / zoom})`,
                }}
                onClick={() =>
                  locations.length === 1
                    ? openMemory(first)
                    : setChoices(locations)
                }
                aria-label={`打开${city}的旅行相册`}
              >
                <i aria-hidden="true" />
                <span>
                  {city}{" "}
                  {primary?.city === city && primary.latin && (
                    <b>{primary.latin}</b>
                  )}
                  <em aria-hidden="true">↗</em>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {memories.length > 1 ? (
        <button className="atlas-legend" onClick={() => setChoices(memories)}>
          <i />
          已点亮 {cityGroups.size} 座城市 ↗
        </button>
      ) : (
        <span className="atlas-legend">
          <i />
          已点亮 {cityGroups.size} 座城市
        </span>
      )}
      {locatedWishes.length > 0 && (
        <button
          className="atlas-wishes-legend"
          onClick={() => setWishList(locatedWishes)}
        >
          <i />
          想去 {locatedWishes.length} 处
        </button>
      )}
      {wishList && (
        <Dialog title="想一起去的地方" onClose={() => setWishList(undefined)}>
          <div className="atlas-group">
            {wishList.map((wish) =>
              onWish ? (
                <button key={wish.id} onClick={() => openWish(wish)}>
                  {wish.city} · {wish.text}
                </button>
              ) : (
                <p key={wish.id}>
                  {wish.city} · {wish.text}
                </p>
              ),
            )}
          </div>
        </Dialog>
      )}
      {choices && (
        <Dialog title="我们的旅行相册" onClose={() => setChoices(undefined)}>
          <div className="atlas-group">
            {choices.map((memory) => (
              <button key={memory.id} onClick={() => openMemory(memory)}>
                {memory.city} · {memory.title}
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {activeAlbum && (
        <TripAlbum
          tripAlbum={activeAlbum}
          onClose={() => setActiveAlbum(undefined)}
        />
      )}
      <div className="atlas-north" aria-hidden="true">
        <span>N</span>
        <svg width="17" height="22" viewBox="0 0 17 22">
          <path d="M8.5 0 15 20 8.5 15Z" fill="#8691a3" />
          <path d="M8.5 0 2 20 8.5 15Z" fill="#d7d4ca" />
        </svg>
      </div>
      <div className="atlas-zoom">
        <button
          aria-label="放大地图"
          disabled={zoom >= 3}
          onClick={() => changeZoom(0.5)}
        >
          +
        </button>
        <button
          aria-label="缩小地图"
          disabled={zoom <= 1}
          onClick={() => changeZoom(-0.5)}
        >
          −
        </button>
      </div>
    </section>
  );
}
