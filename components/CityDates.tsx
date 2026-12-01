"use client";
import { useState, type FormEvent } from "react";
import { BookOpen, ChevronRight, MapPin, Plus } from "lucide-react";
import type { DateAlbumRecord, DatedEntry } from "@/lib/atlas-catalog";
import { photoUrl } from "@/lib/photo-url";
import Dialog from "./Dialog";
import { useShared } from "./useShared";
import "./city-dates.css";

function DateCover({ entry }: { entry: DatedEntry }) {
  return (
    <span className="date-cover">
      {entry.cover ? (
        <img
          src={photoUrl(entry.cover, true, entry.tripAlbum)}
          alt=""
          loading="lazy"
        />
      ) : (
        <BookOpen size={25} strokeWidth={1.4} aria-hidden="true" />
      )}
    </span>
  );
}

function dateLabel(entry: DatedEntry) {
  const start = entry.date.replaceAll("-", ".");
  return entry.endDate && entry.endDate !== entry.date
    ? start + " — " + entry.endDate.replaceAll("-", ".")
    : start;
}

export function CityDateShelf({
  dates,
  onCity,
}: {
  dates: DatedEntry[];
  onCity: (city: string) => void;
}) {
  const cities = new Map<string, { count: number; entry: DatedEntry }>();
  for (const date of dates) {
    const group = cities.get(date.city);
    if (!group) cities.set(date.city, { count: 1, entry: date });
    else {
      group.count++;
      if (date.cover && (!group.entry.cover || date.date > group.entry.date)) {
        group.entry = date;
      }
    }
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
          {[...cities].map(([city, { count, entry }]) => (
            <button
              className="city-date-card"
              key={city}
              onClick={() => onCity(city)}
            >
              <DateCover entry={entry} />
              <span className="city-date-text">
                <strong>
                  <MapPin size={16} aria-hidden="true" />
                  {city}
                </strong>
                <small>{count} 次约会</small>
              </span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          ))}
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
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const name = city || field("city");
    const title = field("title");
    if (!name || !title) {
      setIssue("请填好城市和约会名称。");
      return;
    }
    const end = field("endDate");
    const entry: DateAlbumRecord = {
      id,
      city: name,
      title,
      description: field("description"),
      date: start,
      lat: previous?.lat ?? Number(field("lat")),
      lng: previous?.lng ?? Number(field("lng")),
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
    <form className="paper-form city-date-form" onSubmit={save}>
      {!city && (
        <label>
          城市
          <input name="city" required maxLength={80} />
        </label>
      )}
      {!previous && (
        <div className="city-date-fields">
          <label>
            城市纬度
            <input
              name="lat"
              type="number"
              step="any"
              min="-90"
              max="90"
              required
            />
          </label>
          <label>
            城市经度
            <input
              name="lng"
              type="number"
              step="any"
              min="-180"
              max="180"
              required
            />
          </label>
        </div>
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
          disabled={!records.ready || records.pending}
        >
          {records.pending ? "正在保存…" : "保存并打开相册"}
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
          <ul className="city-date-list">
            {entries.map((entry) => (
              <li key={entry.id}>
                <button onClick={() => onOpen(entry)}>
                  <DateCover entry={entry} />
                  <span className="city-date-text">
                    <small>{dateLabel(entry)}</small>
                    <strong>{entry.title}</strong>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <button
            className="outline-button date-add"
            onClick={() => setAdding(true)}
          >
            <Plus size={15} />
            记一次约会
          </button>
        </>
      )}
    </Dialog>
  );
}
