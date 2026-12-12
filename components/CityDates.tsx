"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookOpen, ChevronRight, MapPin, Plus } from "lucide-react";
import type { DateAlbumRecord, DatedEntry } from "@/lib/atlas-catalog";
import type { CityResult, CitySearchResponse } from "@/lib/city-search-types";
import CitySearch from "./CitySearch";
import { photoUrl } from "@/lib/photo-url";
import Dialog from "./Dialog";
import { useShared } from "./useShared";
import "./city-dates.css";

function DateCover({ entry }: { entry: DatedEntry }) {
  const [unavailable, setUnavailable] = useState("");
  return (
    <span className="date-cover">
      {entry.cover && entry.cover !== unavailable ? (
        <img
          src={photoUrl(entry.cover, true, entry.tripAlbum)}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setUnavailable(entry.cover)}
        />
      ) : (
        <BookOpen size={25} strokeWidth={1.4} aria-hidden="true" />
      )}
    </span>
  );
}

function dateLabel(entry: DatedEntry) {
  const start = entry.date.replaceAll("-", ".");
  if (!entry.endDate || entry.endDate === entry.date) return start;
  const end = entry.endDate.replaceAll("-", ".");
  return start + " — " + (start.slice(0, 4) === end.slice(0, 4) ? end.slice(5) : end);
}

export function CityDateShelf({
  dates,
  onCity,
}: {
  dates: DatedEntry[];
  onCity: (city: string) => void;
}) {
  const cities = new Map<string, DatedEntry[]>();
  for (const date of dates) {
    const group = cities.get(date.city);
    if (group) group.push(date);
    else cities.set(date.city, [date]);
  }
  return (
    <section className="city-dates" aria-label="城市约会">
      <div className="shelf-heading">
        <h2>城市约会</h2>
        <button className="outline-button date-add" onClick={() => onCity("")}>
          <Plus size={15} />
          {cities.size ? "添加城市" : "记下第一次约会"}
        </button>
      </div>
      {cities.size > 0 && (
        <div className="city-date-shelves">
          {[...cities].map(([city, entries]) => {
            const photos = entries.reduce((total, entry) => total + entry.photos.length, 0);
            const covers = entries.filter((entry) => entry.cover).slice(0, 6);
            return (
              <button
                className="city-date-card"
                key={city}
                onClick={() => onCity(city)}
              >
                <span className="city-date-text">
                  <strong><MapPin size={17} strokeWidth={1.5} aria-hidden="true" />{city}</strong>
                  <small>{entries.length} 次约会 · <span>{photos} 张照片</span></small>
                </span>
                <span className="date-prints" aria-hidden="true">
                  {covers.map((entry) => <DateCover entry={entry} key={entry.id} />)}
                </span>
                <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

function DateForm({
  city,
  previous,
  onOpen,
  onCancel,
}: {
  city: string;
  previous?: DatedEntry;
  onOpen: (entry: DatedEntry) => void;
  onCancel: () => void;
}) {
  const records = useShared<DateAlbumRecord[]>("date-albums", []);
  const [id] = useState(() => crypto.randomUUID());
  const [start, setStart] = useState("");
  const [issue, setIssue] = useState("");
  const [query, setQuery] = useState(city);
  const [selected, setSelected] = useState<CityResult>();
  const [resolving, setResolving] = useState(false);
  const lookup = useRef<AbortController | null>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => () => lookup.current?.abort(), []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lookup.current || records.pending || !records.ready) return;
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const name = previous?.city || query.trim();
    const title = field("title");
    if (!name || !title) {
      setIssue("请填好城市和约会名称。");
      return;
    }
    let location = previous ?? selected;
    if (!location) {
      const controller = new AbortController();
      lookup.current = controller;
      setResolving(true);
      setIssue("");
      try {
        const response = await fetch("/api/cities?q=" + encodeURIComponent(name), {
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const result: CitySearchResponse = await response.json();
        if (controller.signal.aborted) return;
        location = result.suggested;
        if (!location) {
          setIssue(result.cities.length ? "有多座城市符合名称，请选择具体城市。" : "没有找到这座城市，试试其他名称。");
          requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>("[role=combobox]")?.focus());
          return;
        }
      } catch {
        if (!controller.signal.aborted) setIssue("暂时无法查找城市，请重试。");
        return;
      } finally {
        lookup.current = null;
        if (!controller.signal.aborted) setResolving(false);
      }
    }
    const end = field("endDate");
    const entry: DateAlbumRecord = {
      id,
      city: location.city,
      title,
      description: field("description"),
      date: start,
      lat: location.lat,
      lng: location.lng,
      ...(end ? { endDate: end } : {}),
    };
    setIssue("");
    if (!Array.isArray(records.value)) {
      setIssue("约会目录暂时无法读取，请刷新重试。");
      return;
    }
    // An earlier save may have reached storage even if its response was lost.
    const saved = records.value.find((item) => item?.id === id);
    if (!saved && !(await records.save([...records.value, entry]))) return;
    const result = saved ?? entry;
    window.dispatchEvent(new Event("our-atlas-album-updated"));
    onOpen({
      ...result,
      places: [result.city],
      photos: [],
      cover: "",
      tripAlbum: {
        id: result.id,
        title: result.title,
        description: result.description,
      },
    });
  }
  return (
    <form className="paper-form city-date-form" ref={form} onSubmit={save}>
      {!previous && (
        <CitySearch value={query} label="城市名称" placeholder="搜索约会城市"
          disabled={resolving || records.pending}
          onChange={(text) => { setQuery(text); setSelected(undefined); setIssue(""); }}
          onSelect={(place) => { setSelected(place); setQuery(place.city); setIssue(""); }}
        />
      )}
      <label>
        约会名称
        <input name="title" required maxLength={120} />
      </label>
      <div className="city-date-fields">
        <label>
          开始日期
          <input
            name="date"
            type="date"
            max="9999-12-31"
            required
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          结束日期（选填）
          <input
            name="endDate"
            type="date"
            min={start || undefined}
            max="9999-12-31"
          />
        </label>
      </div>
      <label>
        约会手记（选填）
        <textarea name="description" rows={3} maxLength={3000} />
      </label>
      {(issue || records.error) && <p role="alert">{issue || records.error}</p>}
      <div className="city-date-actions">
        <button
          type="button"
          className="outline-button"
          onClick={onCancel}
          disabled={records.pending}
        >
          取消
        </button>
        <button
          className="ink-button"
          disabled={!records.ready || records.pending || resolving}
        >
          {resolving || records.pending ? "正在保存…" : "保存并打开相册"}
        </button>
      </div>
    </form>
  );
}

export function CityDateDialog({
  city,
  dates,
  onOpen,
  onClose,
}: {
  city: string;
  dates: DatedEntry[];
  onClose: () => void;
  onOpen: (entry: DatedEntry) => void;
}) {
  const [adding, setAdding] = useState(false);
  const entries = dates
    .filter((entry) => entry.city === city)
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Dialog
      title={city ? city + "的约会" : "记下城市里的约会"}
      onClose={onClose}
    >
      {adding || !city ? (
        <DateForm
          city={city}
          previous={entries[0]}
          onOpen={(entry) => {
            setAdding(false);
            onOpen(entry);
          }}
          onCancel={city ? () => setAdding(false) : onClose}
        />
      ) : (
        <>
          <div className="city-date-tools">
            <span>{entries.length} 次约会</span>
            <button
              className="outline-button date-add"
              onClick={() => setAdding(true)}
            >
              <Plus size={15} aria-hidden="true" />
              记一次约会
            </button>
          </div>
          <ul className="city-date-list">
            {entries.map((entry) => (
              <li key={entry.id}>
                <button onClick={() => onOpen(entry)}>
                  <DateCover entry={entry} />
                  <span className="city-date-text">
                    <small>
                      <span>{dateLabel(entry)}</span>
                      <span>{entry.photos.length} 张</span>
                    </small>
                    <strong>{entry.title}</strong>
                    {entry.description && <span className="date-excerpt">{entry.description}</span>}
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  );
}
