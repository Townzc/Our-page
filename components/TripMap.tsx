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
  const canvas = useRef<SVGSVGElement>(null);
  const [{ width, height }, setSize] = useState({ width: 900, height: 360 });
  useEffect(() => {
    const observer = new ResizeObserver(([{ contentRect }]) => {
      if (contentRect.width && contentRect.height)
        setSize({ width: contentRect.width, height: contentRect.height });
    });
    observer.observe(canvas.current!);
    return () => observer.disconnect();
  }, []);

  const coords = points.map(localPosition);
  const xs = coords.map(([x]) => x);
  const ys = coords.map(([, y]) => y);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  // This country-level artwork has no streets. Keep a regional view even for one stop.
  const scale = coords.length
    ? Math.min(
        width / 200, height / 100,
        Math.max(1, width - 72) / Math.max(1, right - left),
        Math.max(1, height - 98) / Math.max(1, bottom - top),
      )
    : Math.min(width / 720, height / 300);
  const x0 = width / 2 - (coords.length ? (left + right) / 2 : 360) * scale;
  const y0 = height / 2 - (coords.length ? (top + bottom) / 2 : 150) * scale;
  const positions = coords.map(([x, y]) => ({ x: x0 + x * scale, y: y0 + y * scale }));
  // Nearby stops may occupy the same pixels. Group only their labels, never the route.
  const marks: { x: number; y: number; stops: RoutePoint[] }[] = [];
  positions.forEach(({ x, y }, i) => {
    const nearby = marks.find((m) => Math.abs(x - m.x) < 28 && Math.abs(y - m.y) < 28);
    if (nearby) nearby.stops.push(points[i]);
    else marks.push({ x, y, stops: [points[i]] });
  });
  const showNames = marks.length <= 2 || (marks.length <= 5 && !marks.some((a, i) =>
    marks.slice(i + 1).some((b) => Math.abs(a.x - b.x) < 140 && Math.abs(a.y - b.y) < 96),
  ));

  return (
    <svg
      ref={canvas}
      className="trip-local-map"
      width="100%"
      role="img"
      aria-label={points.length ? "行程地图 · " + points.map((p) => p.name).join("、") : "世界地图，尚未标记地点"}
    >
      <image href="/map/world.svg" x={x0} y={y0} width={720 * scale} height={300 * scale} />
      {positions.map(({ x, y }, i) => {
        const point = points[i];
        const last = positions[i - 1];
        return last && points[i - 1].day === point.day && (
          <line
            key={point.id}
            x1={last.x} y1={last.y} x2={x} y2={y}
            stroke={point.color} strokeWidth="1.5" strokeDasharray="4 4"
          />
        );
      })}
      {marks.map(({ x, y, stops }, index) => {
        const point = stops[0];
        const title = stops.map((p) => p.name).join("、");
        const label = stops.length > 1 ? stops.length + " 站" : point.name;
        const short = label.length > 9 ? label.slice(0, 8) + "…" : label;
        const box = short.length * 14 + 20;
        const offset = Math.max(box / 2 + 5 - x, Math.min(width - x - box / 2 - 5, 0));
        const side = marks.length === 2 && y !== marks[1 - index].y
          ? (y > marks[1 - index].y ? 1 : -1)
          : (index % 2 ? 1 : -1);
        return (
          <g key={point.id} transform={`translate(${x} ${y})`}>
            <title>{title}</title>
            {showNames ? (
              <>
                <line y2={side * 23} stroke={point.color} />
                <circle r="15" fill={point.color} opacity=".14" />
                <circle r="9" stroke={point.color} fill="none" opacity=".6" />
                <circle r="5" fill={point.color} stroke="#fff7d8" strokeWidth="1.5" />
                <g transform={`translate(${offset} ${side * 33})`}>
                  <rect x={-box / 2} y="-14" width={box} height="28" rx="5" fill="#102532" stroke={point.color} />
                  <text y="5" textAnchor="middle" fontSize="14" fill="#fbf7ef">{short}</text>
                </g>
              </>
            ) : (
              <>
                <circle r="12" fill={point.color} stroke="#102532" />
                <text y="4" textAnchor="middle" fontSize="11" fill="#102532">
                  {stops.length > 1 ? stops.length + "站" : point.label}
                </text>
              </>
            )}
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
