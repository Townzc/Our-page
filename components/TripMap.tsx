"use client";

import { useEffect, useRef, useState } from "react";

export type MapPoint = { lat: number; lng: number };
export type RoutePoint = MapPoint & {
  id: string;
  name: string;
  day: string;
  label: string;
  color: string;
};
type MapsInstance = {
  fitBounds(bounds: unknown, padding: number): void;
  setCenter(point: MapPoint): void;
  setZoom(zoom: number): void;
  data: {
    addGeoJson(geo: object): void;
    setStyle(
      style: (feature: { getProperty(name: string): string }) => object,
    ): void;
    forEach(callback: (feature: unknown) => void): void;
    remove(feature: unknown): void;
  };
  addListener(
    event: string,
    fn: (value: { latLng?: { toJSON(): MapPoint } }) => void,
  ): { remove(): void };
};
type MapsLibrary = {
  Map: new (element: HTMLElement, options: object) => MapsInstance;
  LatLngBounds: new () => { extend(point: MapPoint): void };
  SymbolPath: { CIRCLE: number };
};
type MapsWindow = Window & {
  google?: { maps?: MapsLibrary };
  ourPageMapsReady?: () => void;
  gm_authFailure?: () => void;
};
let mapsRequest: Promise<MapsLibrary> | undefined;
const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

function loadGoogleMap() {
  const frame = window as MapsWindow;
  if (frame.google?.maps?.Map) return Promise.resolve(frame.google.maps);
  if (!mapsRequest) {
    mapsRequest = new Promise<MapsLibrary>((resolve, reject) => {
      const script = document.createElement("script");
      const fail = () => {
        mapsRequest = undefined;
        script.remove();
        reject(new Error("地图服务暂时无法连接"));
      };
      const timer = window.setTimeout(fail, 15000);
      frame.gm_authFailure = () =>
        window.dispatchEvent(new Event("our-page-map-error"));
      frame.ourPageMapsReady = () => {
        clearTimeout(timer);
        if (frame.google?.maps?.Map) resolve(frame.google.maps);
        else fail();
      };
      script.async = true;
      script.src =
        "https://maps.googleapis.com/maps/api/js?" +
        new URLSearchParams({
          key: key || "",
          callback: "ourPageMapsReady",
          language: "zh-CN",
          loading: "async",
          v: "quarterly",
        });
      script.onerror = () => {
        clearTimeout(timer);
        fail();
      };
      document.head.appendChild(script);
    });
  }
  return mapsRequest;
}

function localPosition(point: MapPoint) {
  return [(point.lng + 180) * 2, (84 - point.lat) * 2];
}

function LocalMap({ points }: { points: RoutePoint[] }) {
  const positions = points.map(localPosition);
  const longitudes = positions.map((point) => point[0]);
  const latitudes = positions.map((point) => point[1]);
  let width = 720,
    cx = 360,
    cy = 145;
  if (points.length) {
    const left = Math.min(...longitudes),
      right = Math.max(...longitudes);
    const top = Math.min(...latitudes),
      bottom = Math.max(...latitudes);
    width = Math.max(
      points.length === 1 ? 24 : 0.02,
      Math.min(720, Math.max(right - left, (bottom - top) * 2.6) * 1.35),
    );
    cx = (left + right) / 2;
    cy = (top + bottom) / 2;
  }
  const height = width / 2.6,
    r = width / 80;
  return (
    <svg
      viewBox={`${cx - width / 2} ${cy - height / 2} ${width} ${height}`}
      width="100%"
      role="img"
      aria-label={
        points.length ? "已标记地点的位置和行程顺序" : "世界地图，尚未标记地点"
      }
    >
      <image href="/map/world.svg" x="0" y="0" width="720" height="300" />
      {points.map((point, index) => {
        const [x, y] = positions[index];
        const last = points[index - 1];
        return (
          <g key={point.id}>
            {last?.day === point.day && (
              <line
                x1={positions[index - 1][0]}
                y1={positions[index - 1][1]}
                x2={x}
                y2={y}
                stroke={point.color}
                strokeWidth={r * 0.25}
                strokeDasharray={`${r * 0.4} ${r * 0.4}`}
              />
            )}
            <circle
              cx={x}
              cy={y}
              r={r}
              fill={point.color}
              stroke="#222d3f"
              strokeWidth={r * 0.25}
            >
              <title>{point.name}</title>
            </circle>
            <text
              x={x}
              y={y + r * 0.38}
              textAnchor="middle"
              fontSize={r * 1.1}
              fill="#242d3d"
            >
              {point.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function TripMap({
  points,
  onPick,
}: {
  points: RoutePoint[];
  onPick?: (point: MapPoint) => void;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const [runtime, setRuntime] = useState<{
    map: MapsInstance;
    library: MapsLibrary;
  }>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key || !canvas.current) return;
    let active = true;
    const failure = () => {
      if (active) {
        setFailed(true);
        setRuntime(undefined);
      }
    };
    window.addEventListener("our-page-map-error", failure);
    loadGoogleMap()
      .then((library) => {
        if (!active || !canvas.current) return;
        const map = new library.Map(canvas.current, {
          center: { lat: 15, lng: 0 },
          zoom: 2,
          fullscreenControl: false,
          streetViewControl: false,
          mapTypeControl: false,
          clickableIcons: false,
        });
        setRuntime({ map, library });
      })
      .catch(failure);
    return () => {
      active = false;
      window.removeEventListener("our-page-map-error", failure);
    };
  }, [attempt]);

  useEffect(() => {
    if (!runtime) return;
    const { map, library } = runtime;
    const previous: unknown[] = [];
    map.data.forEach((feature) => previous.push(feature));
    previous.forEach((feature) => map.data.remove(feature));
    const lines = Array.from(new Set(points.map((point) => point.day)))
      .map((day) => points.filter((point) => point.day === day))
      .filter((group) => group.length > 1);
    map.data.addGeoJson({
      type: "FeatureCollection",
      features: [
        ...lines.map((group) => ({
          type: "Feature",
          properties: { line: true, color: group[0].color },
          geometry: {
            type: "LineString",
            coordinates: group.map((point) => [point.lng, point.lat]),
          },
        })),
        ...points.map((point) => ({
          type: "Feature",
          properties: {
            title: point.name,
            label: point.label,
            color: point.color,
          },
          geometry: { type: "Point", coordinates: [point.lng, point.lat] },
        })),
      ],
    });
    map.data.setStyle((feature) =>
      feature.getProperty("line")
        ? {
            strokeColor: feature.getProperty("color"),
            strokeWeight: 2,
            clickable: false,
          }
        : {
            icon: {
              path: library.SymbolPath.CIRCLE,
              scale: 10,
              strokeColor: "#372d2c",
              strokeWeight: 1,
              fillColor: feature.getProperty("color"),
              fillOpacity: 1,
            },
            label: {
              text: feature.getProperty("label"),
              fontSize: "10px",
              color: "#242a36",
            },
            title: feature.getProperty("title"),
            clickable: false,
          },
    );
    if (points.length === 1) {
      map.setCenter(points[0]);
      map.setZoom(12);
    }
    if (points.length > 1) {
      const bounds = new library.LatLngBounds();
      points.forEach((point) => bounds.extend(point));
      map.fitBounds(bounds, 40);
    }
  }, [runtime, points]);
  useEffect(() => {
    if (!runtime || !onPick) return;
    const listener = runtime.map.addListener("click", (event) => {
      if (event.latLng) onPick(event.latLng.toJSON());
    });
    return () => listener.remove();
  }, [runtime, onPick]);

  return (
    <div className="trip-map-frame">
      {key && !failed ? (
        <div
          className="trip-live-map"
          ref={canvas}
          aria-label="Google Maps 行程地图"
        />
      ) : (
        <LocalMap points={points} />
      )}
      {failed && (
        <p>
          Google Maps 暂时无法加载。
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            重新连接
          </button>
        </p>
      )}
    </div>
  );
}
