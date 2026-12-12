"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { ArrowUpRight, Camera, Heart, MapPin, PencilLine, Plus } from "lucide-react";
import type { AtlasEntry } from "@/lib/atlas-catalog";
import { photoUrl } from "@/lib/photo-url";
import CitySearch from "./CitySearch";
import { wishPlace, type WishPlace } from "@/lib/wish";
import TripMap, { type MapPoint, type RoutePoint } from "./TripMap";
import "./maps.css";

type StopKind = "place" | "stay" | "transport";
type Stop = {
  id: string;
  kind: StopKind;
  name: string;
  address: string;
  start: string;
  end: string;
  startDate?: string;
  endDate?: string;
  startZone?: string;
  endZone?: string;
  detail: string;
  notes: string;
  lat: string;
  lng: string;
};
type Day = { id: string; name: string; date: string; stops: Stop[] };
export type Trip = {
  id: string;
  name: string;
  note: string;
  days: Day[];
  destination?: WishPlace;
  footprint?: WishPlace & {
    group?: string;
    visited?: { id: string; name: string; day: string }[];
  };
  extraFootprints?: (MapPoint & { city: string; group?: string })[];
};
type Snapshot = { value: Trip[] | null; revision: number };
type Editor =
  | { kind: "trip"; item: Trip; startDate?: string; endDate?: string; cityQuery?: string }
  | { kind: "day"; item: Day }
  | { kind: "stop"; item: Stop };

const categories: Record<StopKind, string> = {
  place: "游玩",
  stay: "住宿",
  transport: "交通",
};
const dayColors = ["#eac589", "#acd5c7", "#c5b2db", "#e5afa2", "#9fbfd9"];
const newId = () => crypto.randomUUID();
const newDay = (index: number): Day => ({
  id: newId(),
  name: `第 ${index} 天`,
  date: "",
  stops: [],
});
const newTrip = (): Trip => ({
  id: newId(),
  name: "",
  note: "",
  days: [newDay(1)],
});
const newStop = (): Stop => ({
  id: newId(),
  kind: "place",
  name: "",
  address: "",
  start: "",
  end: "",
  detail: "",
  notes: "",
  lat: "",
  lng: "",
});
const dayMs = 86400000;
function dailyPages(start: string, end: string): Day[] {
  const first = Date.parse(start + "T00:00:00Z");
  const length = (Date.parse(end + "T00:00:00Z") - first) / dayMs + 1;
  if (!Number.isInteger(length) || length < 1)
    throw Error("请检查旅行的起止日期。");
  // The shared store accepts one MiB per document. Guard unbounded calendar input.
  if (length > 3660) throw Error("这段日期超过十年，请缩短日期范围。");
  return Array.from({ length }, (_, index) => ({
    ...newDay(index + 1),
    date: new Date(first + index * dayMs).toISOString().slice(0, 10),
  }));
}
function zoneValid(zone: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
function stopSchedule(stop: Stop, day: Day) {
  if (stop.kind === "place")
    return [stop.start, stop.end].filter(Boolean).join(" — ");
  const endpoint = (
    date: string | undefined,
    time: string,
    zone: string | undefined,
  ) => [date, time, zone].filter(Boolean).join(" ");
  return [
    endpoint(
      stop.startDate || (stop.start ? day.date : ""),
      stop.start,
      stop.startZone,
    ),
    endpoint(
      stop.endDate || (stop.end ? day.date : ""),
      stop.end,
      stop.endZone || stop.startZone,
    ),
  ]
    .filter(Boolean)
    .join(" → ");
}
function replaceOrAppend<T extends { id: string }>(array: T[], item: T) {
  return array.some((existing) => existing.id === item.id)
    ? array.map((existing) => (existing.id === item.id ? item : existing))
    : [...array, item];
}
function shiftItem<T>(items: T[], from: number, direction: number) {
  const to = from + direction;
  if (from < 0 || to < 0 || to >= items.length) return items;
  const next = [...items];
  [next[to], next[from]] = [next[from], next[to]];
  return next;
}
function navUrl(stop: Stop) {
  const target =
    stop.lat && stop.lng
      ? stop.lat + "," + stop.lng
      : stop.address || stop.name;
  return (
    "https://www.google.com/maps/dir/?" +
    new URLSearchParams({ api: "1", destination: target })
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="trip-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      className="trip-dialog"
      aria-label={title}
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="trip-topline">
        <h3>{title}</h3>
        <button type="button" onClick={onClose} aria-label="关闭">
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}

export default function Trips({ albums = [], initialName, initialDestination, requestedTripId }: {
  albums?: AtlasEntry[];
  initialName?: string;
  initialDestination?: WishPlace;
  requestedTripId?: string;
} = {}) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState<
    "loading" | "load-error" | "ready" | "saving" | "unsaved" | "conflict"
  >("loading");
  const [tripId, selectTrip] = useState("");
  const [dayId, selectDay] = useState("");
  const [scope, setScope] = useState<"all" | "day">("all");
  const [editor, setEditor] = useState<Editor>();
  const [editorError, setEditorError] = useState("");
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const zoneOptions = useMemo(
    () =>
      Array.from(
        new Set([browserZone, "UTC", ...Intl.supportedValuesOf("timeZone")]),
      ),
    [browserZone],
  );
  const [archive, setArchive] = useState<{
    visited: string[];
    query: string;
    place?: WishPlace;
  }>();
  useEffect(() => {
    if (requestedTripId) {
      selectTrip(requestedTripId);
      selectDay("");
    }
  }, [requestedTripId]);
  const offeredName = useRef("");
  useEffect(() => {
    if (
      status === "ready" &&
      initialName &&
      offeredName.current !== initialName
    ) {
      offeredName.current = initialName;
      setEditor({
        kind: "trip",
        item: { ...newTrip(), name: initialName.slice(0, 100), destination: initialDestination },
      });
    }
  }, [status, initialName, initialDestination]);
  const [ask, setAsk] = useState<{ text: string; run: () => void }>();
  const [remote, setRemote] = useState<Snapshot>();
  const [requestId, reload] = useState(0);
  const busy = useRef(false);
  const trip = trips.find((item) => item.id === tripId) ?? trips[0];
  const day = trip?.days.find((item) => item.id === dayId) ?? trip?.days[0];

  useEffect(() => {
    let alive = true;
    setStatus("loading");
    fetch("/api/state?key=trips", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("load");
        const snapshot: Snapshot = await response.json();
        if (!alive) return;
        setTrips(snapshot.value ?? []);
        setRevision(snapshot.revision);
        setStatus("ready");
      })
      .catch(() => {
        if (alive) setStatus("load-error");
      });
    return () => {
      alive = false;
    };
  }, [requestId]);

  useEffect(() => {
    if (status !== "ready" || editor || ask || archive) return;
    const controller = new AbortController();
    const refresh = async () => {
      if (document.visibilityState !== "visible" || busy.current) return;
      try {
        const response = await fetch("/api/state?key=trips", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const latest: Snapshot = await response.json();
        if (
          !controller.signal.aborted &&
          !busy.current &&
          latest.revision > revision
        ) {
          setTrips(latest.value ?? []);
          setRevision(latest.revision);
        }
      } catch {
        /* The current itinerary stays available offline. */
      }
    };
    window.addEventListener("focus", refresh);
    const interval = window.setInterval(refresh, 30000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, [revision, status, editor, ask, archive]);

  const save = async (next: Trip[], baseRevision = revision) => {
    if (busy.current) return;
    busy.current = true;
    setTrips(next);
    setStatus("saving");
    try {
      const response = await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "trips",
          value: next,
          revision: baseRevision,
        }),
      });
      if (response.status === 409) {
        const current: Snapshot = await response.json();
        if (JSON.stringify(current.value) === JSON.stringify(next)) {
          setRevision(current.revision);
          setStatus("ready");
          return;
        }
        setRemote(current);
        setStatus("conflict");
        return;
      }
      if (!response.ok) throw new Error("save");
      const snapshot: Snapshot = await response.json();
      setRevision(snapshot.revision);
      window.dispatchEvent(new Event("our-page-trips-saved"));
      window.dispatchEvent(
        new CustomEvent("our-page-state-updated", { detail: "trips" }),
      );
      setStatus("ready");
    } catch {
      setStatus("unsaved");
    } finally {
      busy.current = false;
    }
  };
  const updateTrip = (updated: Trip) =>
    void save(replaceOrAppend(trips, updated));
  const updateDay = (updated: Day) => {
    if (trip)
      updateTrip({ ...trip, days: replaceOrAppend(trip.days, updated) });
  };
  const completeEditor = (event: FormEvent) => {
    event.preventDefault();
    if (!editor || busy.current) return;
    const name = editor.item.name.trim() || (editor.kind === "trip" ? editor.item.destination?.city : "");
    if (editor.kind === "trip" && editor.cityQuery?.trim() && !editor.item.destination) {
      setEditorError("请从搜索结果中选中目的地城市。");
      return;
    }
    if (!name) return;
    if (editor.kind === "trip") {
      let days = editor.item.days;
      if (editor.startDate || editor.endDate) {
        try {
          days = dailyPages(editor.startDate || "", editor.endDate || "");
        } catch (error) {
          setEditorError((error as Error).message);
          return;
        }
      }
      updateTrip({ ...editor.item, name, days });
      selectTrip(editor.item.id);
    }
    if (editor.kind === "day") {
      updateDay({ ...editor.item, name });
      selectDay(editor.item.id);
    }
    if (editor.kind === "stop" && day) {
      let updated = { ...editor.item, name };
      if (updated.kind !== "place") {
        const startZone = updated.startZone?.trim() || browserZone;
        const endZone = updated.endZone?.trim() || startZone;
        if (!zoneValid(startZone) || !zoneValid(endZone)) {
          setEditorError("请输入有效的 IANA 时区，例如 Europe/Paris。");
          return;
        }
        const startDate = updated.startDate ?? day.date;
        const endDate = updated.endDate ?? startDate;
        if (
          startZone === endZone &&
          startDate &&
          endDate &&
          (endDate < startDate ||
            (endDate === startDate &&
              updated.start &&
              updated.end &&
              updated.end < updated.start))
        ) {
          setEditorError("结束时间早于开始时间，请检查日期和时区。");
          return;
        }
        updated = { ...updated, startZone, endZone, startDate, endDate };
      }
      updateDay({
        ...day,
        stops: replaceOrAppend(day.stops, updated),
      });
    }
    closeEditor();
  };
  const moveStop = (id: string, targetId: string) => {
    if (!trip || !day || !targetId || targetId === day.id) return;
    const moving = day.stops.find((item) => item.id === id);
    if (!moving) return;
    updateTrip({
      ...trip,
      days: trip.days.map((item) => {
        if (item.id === day.id)
          return {
            ...item,
            stops: item.stops.filter((stop) => stop.id !== id),
          };
        if (item.id === targetId)
          return { ...item, stops: [...item.stops, moving] };
        return item;
      }),
    });
  };
  const displayedDays = useMemo(
    () => (scope === "all" ? (trip?.days ?? []) : day ? [day] : []),
    [scope, trip, day],
  );
  const colors = useMemo(
    () =>
      new Map(
        (trip?.days ?? []).map((day, index) => [
          day.id,
          dayColors[index % dayColors.length],
        ]),
      ),
    [trip],
  );
  const points = useMemo<RoutePoint[]>(
    () =>
      displayedDays.flatMap((d) =>
        d.stops.flatMap((s, i) =>
          s.lat && s.lng
            ? [
                {
                  lat: Number(s.lat),
                  lng: Number(s.lng),
                  name: s.name,
                  id: s.id,
                  day: d.id,
                  color: colors.get(d.id) || dayColors[0],
                  label: String(i + 1),
                },
              ]
            : [],
        ),
      ),
    [displayedDays, colors],
  );
  const [pickOnMap, setPickOnMap] = useState(false);
  const setCoords = useCallback((point: MapPoint) => {
    setEditor((prev) =>
      prev?.kind === "stop"
        ? {
            ...prev,
            item: {
              ...prev.item,
              lat: point.lat.toFixed(6),
              lng: point.lng.toFixed(6),
            },
          }
        : prev,
    );
    setPickOnMap(false);
  }, []);
  const closeEditor = () => {
    setEditor(undefined);
    setPickOnMap(false);
    setEditorError("");
  };
  const closeAsk = () => setAsk(undefined);
  const startArchive = () => {
    if (!trip) return;
    const place = trip.footprint ?? trip.destination;
    setArchive({
      visited: trip.footprint?.visited?.map((v) => v.id) ?? [],
      query: place?.city ?? "",
      place,
    });
  };
  const album = albums.find((entry) => entry.id === trip?.id);
  const cover = album?.photos.find((photo) => photo.id === album.cover) ?? album?.photos[0];
  const albumLink = album && trip?.footprint ? "#trips/trip/" + encodeURIComponent(album.id) : "";
  const cityPins = useMemo<RoutePoint[]>(() => {
    const places = trip?.footprint
      ? [trip.footprint, ...(trip.extraFootprints ?? [])]
      : trip?.destination ? [trip.destination] : [];
    return places.map(({ city, lat, lng }, index) => ({
      name: city, lat, lng,
      id: "city-" + index,
      day: "city-" + index,
      label: String(index + 1),
      color: trip?.footprint ? dayColors[0] : "#e0e2e1",
    }));
  }, [trip]);
  const destinations = [...new Set(cityPins.map((pin) => pin.name))].join(" · ");
  const showCities = !points.length && !!cityPins.length && (scope === "all" || !day);
  const shortNames = trips.map((item) => item.name.split(" · ")[0]);
  const [title, ...rest] = trip?.name.split(" · ") ?? [];
  const unavailable =
    status === "saving" || status === "unsaved" || status === "conflict";
  const patchEditor = (key: string, value: string) =>
    setEditor(
      (current) =>
        current &&
        ({ ...current, item: { ...current.item, [key]: value } } as Editor),
    );

  return (
    <section className="trips-page">
      <header className="trip-hero">
        <div>
          <p className="trip-kicker" lang="en">
            TRAVEL JOURNAL
          </p>
          <h1>双人旅行手册</h1>
        </div>
        {status !== "loading" && status !== "load-error" && (
          <button
            className="trip-gold"
            disabled={unavailable}
            onClick={() => setEditor({ kind: "trip", item: newTrip() })}
          >
            <Plus size={16} aria-hidden="true" /> 新建旅行
          </button>
        )}
      </header>
      {status === "loading" && <p role="status">正在打开旅行手册…</p>}
      {status === "load-error" && (
        <div className="trip-alert" role="alert">
          旅行手册暂时无法读取。
          <button onClick={() => reload((n) => n + 1)}>重试</button>
        </div>
      )}
      {status === "unsaved" && (
        <div className="trip-alert" role="alert">
          本次修改仍在当前页面，请在离开前重试保存。
          <button onClick={() => void save(trips)}>重新保存</button>
        </div>
      )}
      {status === "conflict" && remote && (
        <div className="trip-alert" role="alert">
          <p>
            对方刚刚更新了手册。你可以采用最新版本，也可以保留一份独立的旅行副本。
          </p>
          <button
            onClick={() => {
              setTrips(remote.value ?? []);
              setRevision(remote.revision);
              setRemote(undefined);
              setStatus("ready");
            }}
          >
            采用对方的版本
          </button>
          {trip && (
            <button
              onClick={() => {
                const copy = {
                  ...trip,
                  id: newId(),
                  name: trip.name + "（我的副本）",
                };
                selectTrip(copy.id);
                void save([...(remote.value ?? []), copy], remote.revision);
              }}
            >
              把当前旅行另存为副本
            </button>
          )}
        </div>
      )}
      {status !== "loading" &&
        status !== "load-error" &&
        (!trip ? (
          <div className="trip-blank">
            <svg
              width="70"
              height="70"
              viewBox="0 0 70 70"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="35"
                cy="35"
                r="28"
                stroke="currentColor"
                strokeDasharray="2 4"
              />
              <circle cx="35" cy="35" r="24" stroke="currentColor" />
              <path d="M45 20 38 39 25 50l7-20z" stroke="currentColor" />
              <path d="m35 35 10-15-7 19z" fill="currentColor" />
            </svg>
            <h2>下一站，去哪里？</h2>
            <p>从一个目的地开始，把想去的地方放进每天的行程。</p>
            <button
              className="trip-gold"
              disabled={unavailable}
              onClick={() => setEditor({ kind: "trip", item: newTrip() })}
            >
              创建第一段旅程
            </button>
          </div>
        ) : (
          <>
            <nav className="trip-tabs" aria-label="选择旅行">
              {trips.map((item, index) => (
                <button
                  key={item.id}
                  title={item.name}
                  aria-label={item.name}
                  aria-pressed={item.id === trip.id}
                  onClick={() => {
                    selectTrip(item.id);
                    selectDay("");
                    if (requestedTripId) window.location.hash = "trips/plan/" + encodeURIComponent(item.id);
                  }}
                >
                  {shortNames.indexOf(shortNames[index]) === shortNames.lastIndexOf(shortNames[index])
                    ? shortNames[index] : item.name}
                </button>
              ))}
            </nav>
            <div className="trip-panel trip-journal">
              <div className="trip-spread">
                <div className="trip-story">
                  {destinations && (
                    <p className="trip-location">
                      <MapPin size={14} aria-hidden="true" />
                      {trip.footprint ? "已点亮" : "想去"} · {destinations}
                    </p>
                  )}
                  <h2>
                    {title}
                    {rest.length > 0 && <> · <span>{rest.join(" · ")}</span></>}
                  </h2>
                  {trip.note && <p className="trip-note">{trip.note}</p>}
                  <div className="trip-archive-row">
                    {albumLink && (
                      <a href={albumLink} aria-label="打开旅行相册">
                        <Camera size={15} aria-hidden="true" />
                        <span><span>打开旅行</span>相册</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    )}
                    <button disabled={unavailable} onClick={startArchive}>
                      {trip.footprint ? "编辑地图足迹" : "去过了，点亮城市"}
                    </button>
                    <button
                      disabled={unavailable}
                      onClick={() => setEditor({ kind: "trip", item: trip })}
                    >
                      <PencilLine size={14} aria-hidden="true" /> 编辑旅行
                    </button>
                  </div>
                </div>
                {albumLink && album && cover && (
                  <a className="trip-print" href={albumLink} aria-label={"翻开" + trip.name + "相册"}>
                    <img
                      key={album.id + "/" + cover.id}
                      src={photoUrl(cover.id, false, album.tripAlbum)}
                      alt={cover.title}
                      width={cover.width}
                      height={cover.height}
                    />
                    <span>
                      {cover.title}
                      <Heart size={17} strokeWidth={1.6} aria-hidden="true" />
                    </span>
                  </a>
                )}
              </div>
              <nav className="trip-days" aria-label="行程天数">
                {trip.days.map((item, index) => (
                  <button
                    key={item.id}
                    aria-pressed={item.id === day?.id}
                    onClick={() => selectDay(item.id)}
                  >
                    <small>DAY {String(index + 1).padStart(2, "0")}</small>
                    {item.name}
                  </button>
                ))}
                <button
                  disabled={unavailable}
                  onClick={() =>
                    setEditor({
                      kind: "day",
                      item: newDay(trip.days.length + 1),
                    })
                  }
                >
                  <Plus size={15} aria-hidden="true" /> {trip.days.length ? "加一天" : "添加第一天的行程"}
                </button>
              </nav>
              {day && (
                <div className="trip-itinerary">
                  <div className="trip-topline">
                    <div>
                      <h3>{day.name}</h3>
                      {day.date && <time>{day.date}</time>}
                    </div>
                    <button
                      disabled={unavailable}
                      onClick={() => setEditor({ kind: "day", item: day })}
                    >
                      编辑当天
                    </button>
                  </div>
                  {!day.stops.length && (
                    <p className="trip-muted">
                      这一天还留着空白，先放进一个最想去的地方。
                    </p>
                  )}
                  <ol className="trip-stops">
                    {day.stops.map((stop, i) => (
                      <li key={stop.id}>
                        <span className="trip-number">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div className="trip-stop-body">
                          <p className="trip-meta">
                            {categories[stop.kind]}{" "}
                            {stopSchedule(stop, day) &&
                              " · " + stopSchedule(stop, day)}
                          </p>
                          <h4>{stop.name}</h4>
                          {stop.address && <p>{stop.address}</p>}
                          {stop.detail && <p>{stop.detail}</p>}
                          {stop.notes && <p>{stop.notes}</p>}
                          <div className="trip-actions">
                            <a
                              href={navUrl(stop)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Google Maps 导航 ↗
                            </a>
                            <button
                              onClick={() =>
                                setEditor({ kind: "stop", item: stop })
                              }
                              disabled={unavailable}
                            >
                              编辑
                            </button>
                            <button
                              disabled={unavailable || i === 0}
                              aria-label={`上移${stop.name}`}
                              onClick={() =>
                                updateDay({
                                  ...day,
                                  stops: shiftItem(day.stops, i, -1),
                                })
                              }
                            >
                              ↑
                            </button>
                            <button
                              disabled={
                                unavailable || i === day.stops.length - 1
                              }
                              aria-label={`下移${stop.name}`}
                              onClick={() =>
                                updateDay({
                                  ...day,
                                  stops: shiftItem(day.stops, i, 1),
                                })
                              }
                            >
                              ↓
                            </button>
                            {trip.days.length > 1 && (
                              <select
                                aria-label={`移动${stop.name}到其他日期`}
                                disabled={unavailable}
                                value=""
                                onChange={(event) =>
                                  moveStop(stop.id, event.target.value)
                                }
                              >
                                <option value="">移至其他天</option>
                                {trip.days
                                  .filter((item) => item.id !== day.id)
                                  .map((item) => (
                                    <option key={item.id} value={item.id}>
                                      {item.name}
                                    </option>
                                  ))}
                              </select>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <button
                    className="trip-outline"
                    disabled={unavailable}
                    onClick={() => setEditor({ kind: "stop", item: newStop() })}
                  >
                    <Plus size={15} aria-hidden="true" /> 添加行程
                  </button>
                </div>
              )}
            </div>
            <div className="trip-panel trip-route">
              <div className="trip-topline">
                <h2>行程地图</h2>
                {day && <div className="trip-toggle">
                  <button
                    aria-pressed={scope === "all"}
                    onClick={() => setScope("all")}
                  >
                    全程
                  </button>
                  <button
                    aria-pressed={scope === "day"}
                    onClick={() => setScope("day")}
                  >
                    当天
                  </button>
                </div>}
              </div>
              <TripMap points={showCities ? cityPins : points} />
              <p className="trip-caption">
                {showCities
                  ? cityPins.map((pin) => pin.label + " · " + pin.name).join("　")
                  : points.length
                  ? "按游览顺序连线。打开对应地点的导航可查看实际路线。"
                  : "保存地点位置后，可以在这里查看行程路线。"}
              </p>
              {displayedDays.map(
                (d) =>
                  d.stops.length > 0 && (
                    <div key={d.id} className="trip-stop-links">
                      <b style={{ color: colors.get(d.id) }}>{d.name}</b>
                      {d.stops.map((item, index) => (
                        <a
                          key={item.id}
                          href={navUrl(item)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {index + 1}. {item.name} ↗
                        </a>
                      ))}
                    </div>
                  ),
              )}
            </div>
          </>
        ))}
      {editor && (
        <Modal
          title={
            editor.kind === "trip"
              ? "旅行资料"
              : editor.kind === "day"
                ? "当天安排"
                : "行程详情"
          }
          onClose={closeEditor}
        >
          <form onSubmit={completeEditor} className="trip-form">
            {editor.kind === "stop" && (
              <Field label="类型">
                <select
                  aria-label="类型"
                  value={editor.item.kind}
                  onChange={(e) => patchEditor("kind", e.target.value)}
                >
                  {Object.entries(categories).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {editor.kind === "trip" && !editor.item.footprint && (
              <CitySearch
                value={editor.cityQuery ?? editor.item.destination?.city ?? ""}
                label="目的地城市"
                placeholder="搜索想去的城市"
                onChange={(cityQuery) => {
                  setEditor({ ...editor, cityQuery, item: { ...editor.item, destination: undefined } });
                  setEditorError("");
                }}
                onSelect={(city) => {
                  setEditor({ ...editor, cityQuery: city.city, item: { ...editor.item, destination: wishPlace(city) } });
                  setEditorError("");
                }}
              />
            )}
            <Field
              label={
                editor.kind === "trip"
                  ? "旅行名称"
                  : editor.kind === "day"
                    ? "当天标题"
                    : editor.item.kind === "stay"
                      ? "住宿名称"
                      : editor.item.kind === "transport"
                        ? "交通安排"
                        : "地点名称"
              }
            >
              <input
                autoFocus={editor.kind !== "trip"}
                required={editor.kind !== "trip" || !editor.item.destination}
                placeholder={editor.kind === "trip" ? editor.item.destination?.city : undefined}
                maxLength={100}
                value={editor.item.name}
                onChange={(e) => patchEditor("name", e.target.value)}
              />
            </Field>
            {editor.kind === "trip" &&
              !trips.some((t) => t.id === editor.item.id) && (
                <div className="trip-field-row">
                  <Field label="旅行开始日期">
                    <input
                      type="date"
                      required={Boolean(editor.endDate)}
                      value={editor.startDate || ""}
                      onChange={(e) =>
                        setEditor({ ...editor, startDate: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="旅行结束日期">
                    <input
                      type="date"
                      min={editor.startDate}
                      required={Boolean(editor.startDate)}
                      value={editor.endDate || ""}
                      onChange={(e) =>
                        setEditor({ ...editor, endDate: e.target.value })
                      }
                    />
                  </Field>
                </div>
              )}
            {editorError && <p role="alert">{editorError}</p>}
            {editor.kind === "trip" && (
              <Field label="旅行备注">
                <textarea
                  value={editor.item.note}
                  maxLength={2000}
                  onChange={(e) => patchEditor("note", e.target.value)}
                />
              </Field>
            )}
            {editor.kind === "day" && (
              <Field label="日期">
                <input
                  type="date"
                  value={editor.item.date}
                  onChange={(e) => patchEditor("date", e.target.value)}
                />
              </Field>
            )}
            {editor.kind === "stop" && (
              <>
                <Field
                  label={
                    editor.item.kind === "transport" ? "抵达地点或地址" : "地址"
                  }
                >
                  <input
                    value={editor.item.address}
                    maxLength={300}
                    onChange={(e) => patchEditor("address", e.target.value)}
                  />
                </Field>
                {editor.item.kind !== "place" && (
                  <>
                    <div className="trip-field-row">
                      <Field
                        label={
                          editor.item.kind === "stay" ? "入住日期" : "出发日期"
                        }
                      >
                        <input
                          type="date"
                          value={editor.item.startDate ?? day?.date ?? ""}
                          onChange={(e) =>
                            patchEditor("startDate", e.target.value)
                          }
                        />
                      </Field>
                      <Field
                        label={
                          editor.item.kind === "stay" ? "退房日期" : "抵达日期"
                        }
                      >
                        <input
                          type="date"
                          value={
                            editor.item.endDate ??
                            editor.item.startDate ??
                            day?.date ??
                            ""
                          }
                          onChange={(e) =>
                            patchEditor("endDate", e.target.value)
                          }
                        />
                      </Field>
                    </div>
                    <div className="trip-field-row">
                      <Field
                        label={
                          editor.item.kind === "stay" ? "入住时区" : "出发时区"
                        }
                      >
                        <input
                          list="trip-timezones"
                          placeholder={browserZone}
                          value={editor.item.startZone ?? ""}
                          onChange={(e) =>
                            patchEditor("startZone", e.target.value)
                          }
                        />
                      </Field>
                      <Field
                        label={
                          editor.item.kind === "stay" ? "退房时区" : "抵达时区"
                        }
                      >
                        <input
                          list="trip-timezones"
                          placeholder={editor.item.startZone || browserZone}
                          value={editor.item.endZone ?? ""}
                          onChange={(e) =>
                            patchEditor("endZone", e.target.value)
                          }
                        />
                      </Field>
                    </div>
                    <datalist id="trip-timezones">
                      {zoneOptions.map((zone) => (
                        <option key={zone} value={zone} />
                      ))}
                    </datalist>
                  </>
                )}
                <div className="trip-field-row">
                  <Field
                    label={
                      editor.item.kind === "stay"
                        ? "入住时间"
                        : editor.item.kind === "transport"
                          ? "出发时间"
                          : "开始时间"
                    }
                  >
                    <input
                      type="time"
                      value={editor.item.start}
                      onChange={(e) => patchEditor("start", e.target.value)}
                    />
                  </Field>
                  <Field
                    label={
                      editor.item.kind === "stay"
                        ? "退房时间"
                        : editor.item.kind === "transport"
                          ? "抵达时间"
                          : "结束时间"
                    }
                  >
                    <input
                      type="time"
                      value={editor.item.end}
                      onChange={(e) => patchEditor("end", e.target.value)}
                    />
                  </Field>
                </div>
                {editor.item.kind !== "place" && (
                  <Field
                    label={
                      editor.item.kind === "stay"
                        ? "房型和预订信息"
                        : "交通方式、班次和出发地点"
                    }
                  >
                    <input
                      value={editor.item.detail}
                      maxLength={500}
                      onChange={(e) => patchEditor("detail", e.target.value)}
                    />
                  </Field>
                )}
                <Field label="备注">
                  <textarea
                    maxLength={2000}
                    value={editor.item.notes}
                    onChange={(e) => patchEditor("notes", e.target.value)}
                  />
                </Field>
                <details>
                  <summary>精确位置（选填）</summary>
                  <div className="trip-field-row">
                  <Field label="纬度（选填）">
                    <input
                      type="number"
                      min="-90"
                      max="90"
                      step="any"
                      required={Boolean(editor.item.lng)}
                      value={editor.item.lat}
                      onChange={(e) => patchEditor("lat", e.target.value)}
                    />
                  </Field>
                  <Field label="经度（选填）">
                    <input
                      type="number"
                      min="-180"
                      max="180"
                      step="any"
                      required={Boolean(editor.item.lat)}
                      value={editor.item.lng}
                      onChange={(e) => patchEditor("lng", e.target.value)}
                    />
                  </Field>
                </div>
                </details>
                {process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY && (
                  <>
                    {pickOnMap ? (
                      <>
                        <p>点选地图上的位置</p>
                        <TripMap points={points} onPick={setCoords} />
                      </>
                    ) : (
                      <button type="button" onClick={() => setPickOnMap(true)}>
                        在地图上选点
                      </button>
                    )}
                  </>
                )}
              </>
            )}
            <div className="trip-form-actions">
              <button
                className="trip-gold"
                type="submit"
                disabled={(!editor.item.name.trim() && !(editor.kind === "trip" && editor.item.destination)) || unavailable}
              >
                保存
              </button>
              <button type="button" onClick={closeEditor}>
                取消
              </button>
            </div>
          </form>
          {editor.kind === "trip" && trip && editor.item.id === trip.id && (
            <div className="trip-manage">
              <button
                disabled={trips.indexOf(trip) === 0}
                onClick={() => {
                  void save(shiftItem(trips, trips.indexOf(trip), -1));
                  closeEditor();
                }}
              >
                旅行前移
              </button>
              <button
                disabled={trips.indexOf(trip) === trips.length - 1}
                onClick={() => {
                  void save(shiftItem(trips, trips.indexOf(trip), 1));
                  closeEditor();
                }}
              >
                旅行后移
              </button>
              <button
                onClick={() => {
                  closeEditor();
                  setAsk({
                    text: `删除「${trip.name}」及其中的全部行程？`,
                    run: () =>
                      void save(trips.filter((item) => item.id !== trip.id)),
                  });
                }}
              >
                删除旅行
              </button>
            </div>
          )}
          {editor.kind === "day" &&
            trip &&
            day &&
            editor.item.id === day.id && (
              <div className="trip-manage">
                <button
                  disabled={trip.days.indexOf(day) === 0}
                  onClick={() => {
                    updateTrip({
                      ...trip,
                      days: shiftItem(trip.days, trip.days.indexOf(day), -1),
                    });
                    closeEditor();
                  }}
                >
                  当天前移
                </button>
                <button
                  disabled={trip.days.indexOf(day) === trip.days.length - 1}
                  onClick={() => {
                    updateTrip({
                      ...trip,
                      days: shiftItem(trip.days, trip.days.indexOf(day), 1),
                    });
                    closeEditor();
                  }}
                >
                  当天后移
                </button>
                <button
                  onClick={() => {
                    closeEditor();
                    setAsk({
                      text: `删除「${day.name}」及其中的全部行程？`,
                      run: () =>
                        updateTrip({
                          ...trip,
                          days: trip.days.filter((item) => item.id !== day.id),
                        }),
                    });
                  }}
                >
                  删除当天
                </button>
              </div>
            )}
          {editor.kind === "stop" &&
            day?.stops.some((item) => item.id === editor.item.id) && (
              <div className="trip-manage">
                <button
                  onClick={() => {
                    const id = editor.item.id;
                    closeEditor();
                    setAsk({
                      text: `删除「${editor.item.name}」？`,
                      run: () =>
                        updateDay({
                          ...day,
                          stops: day.stops.filter((item) => item.id !== id),
                        }),
                    });
                  }}
                >
                  删除行程
                </button>
              </div>
            )}
        </Modal>
      )}
      {archive && trip && (
        <Modal title="收进足迹地图" onClose={() => setArchive(undefined)}>
          <form
            className="trip-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!archive.place) return;
              updateTrip({
                ...trip,
                footprint: {
                  ...trip.footprint,
                  visited: trip.days.flatMap((d) =>
                    d.stops
                      .filter((stop) => archive.visited.includes(stop.id))
                      .map((stop) => ({
                        id: stop.id,
                        name: stop.name,
                        day: d.name,
                      })),
                  ),
                  city: archive.place.city,
                  lat: archive.place.lat,
                  lng: archive.place.lng,
                  cityId: archive.place.cityId,
                  country: archive.place.country,
                  region: archive.place.region,
                },
              });
              setArchive(undefined);
            }}
          >
            <CitySearch
              label="去过的城市"
              value={archive.query}
              onChange={(query) => setArchive({ ...archive, query, place: undefined })}
              onSelect={(city) => setArchive({ ...archive, query: city.city, place: wishPlace(city) })}
            />
            {trip.days.some((d) => d.stops.length > 0) && (
              <fieldset className="trip-visited">
                <legend>收进相册的已去地点</legend>
                {trip.days.flatMap((d) =>
                  d.stops.map((stop) => (
                    <label key={stop.id}>
                      <input
                        type="checkbox"
                        checked={archive.visited.includes(stop.id)}
                        onChange={(e) =>
                          setArchive({
                            ...archive,
                            visited: e.target.checked
                              ? [...archive.visited, stop.id]
                              : archive.visited.filter((id) => id !== stop.id),
                          })
                        }
                      />
                      {d.name} · {stop.name}
                    </label>
                  )),
                )}
              </fieldset>
            )}
            <p>点亮后，可以从首页地图打开这段旅行的相册。</p>
            <div className="trip-form-actions">
              <button className="trip-gold" disabled={!archive.place}>
                保存足迹
              </button>
              <button type="button" onClick={() => setArchive(undefined)}>
                取消
              </button>
            </div>
          </form>
        </Modal>
      )}
      {ask && (
        <Modal title={ask.text} onClose={closeAsk}>
          <div className="trip-actions">
            <button onClick={closeAsk}>取消</button>
            <button
              onClick={() => {
                ask.run();
                closeAsk();
              }}
            >
              确认删除
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
