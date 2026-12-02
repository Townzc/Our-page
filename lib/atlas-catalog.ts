import "server-only";
import { readAlbum, tripAlbumPrefix, type Photo } from "./album-storage";
import type { Journal } from "./journal";
import { getState } from "./store";
import type { Trip } from "@/components/Trips";

export type AtlasEntry = {
  id: string;
  title: string;
  description: string;
  places: string[];
  cover: string;
  photos: Photo[];
  tripAlbum?: { id: string; title: string; description: string };
};
export type DateAlbumRecord = {
  id: string;
  title: string;
  description: string;
  city: string;
  lat: number;
  lng: number;
  date: string;
  endDate?: string;
};
export type DatedEntry = AtlasEntry & DateAlbumRecord;
export type AtlasCatalog = {
  albums: AtlasEntry[];
  dates: DatedEntry[];
  partial?: boolean;
};

async function readPrimary(journal: Journal): Promise<AtlasEntry | undefined> {
  const { title, description, cover, photos } = await readAlbum();
  if (!photos.length && !journal.place) return;
  return {
    id: "primary",
    title,
    description,
    places: journal.place ? [journal.place.city] : [],
    cover,
    photos,
  };
}

function tripInfo(trip: Trip) {
  const places = [trip.footprint!, ...(trip.extraFootprints ?? [])]
    .map((point) => point.city.trim())
    .filter(Boolean);
  const visited = trip.footprint?.visited
    ?.map((stop) => stop.name)
    .filter(Boolean);
  const description = [
    trip.note,
    visited?.length && "一起去过 · " + visited.join("、"),
  ]
    .filter(Boolean)
    .join("　");
  const tripAlbum = { id: trip.id, title: trip.name, description };
  return {
    ...tripAlbum,
    places: [...new Set(places)],
    tripAlbum,
  };
}

async function readTrip(trip: Trip): Promise<AtlasEntry> {
  const { cover, photos } = await readAlbum(tripAlbumPrefix(trip.id));
  return { ...tripInfo(trip), cover, photos };
}

async function archivedAlbums() {
  const { value } = await getState("trips");
  const trips: Trip[] = Array.isArray(value) ? value : [];
  const unique = new Map<string, Trip>();
  for (const trip of trips) {
    if (trip?.footprint?.city && typeof trip.id === "string") {
      unique.set(trip.id, trip);
    }
  }
  const primary = unique.get("primary");
  unique.delete("primary");
  const entries = await Promise.allSettled([...unique.values()].map(readTrip));
  const albums = entries.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : [],
  );
  return { albums, primary, partial: albums.length !== entries.length };
}

function calendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const time = Date.parse(value + "T00:00:00Z");
  return (
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
  );
}

function dateRecord(value: unknown): DateAlbumRecord | undefined {
  if (!value || typeof value !== "object") return;
  const row = value as Partial<DateAlbumRecord>;
  if (
    typeof row.id !== "string" ||
    !/^[a-zA-Z0-9_-]{1,64}$/.test(row.id) ||
    row.id === "primary" ||
    typeof row.title !== "string" ||
    !row.title.trim() ||
    typeof row.city !== "string" ||
    !row.city.trim() ||
    typeof row.lat !== "number" ||
    !Number.isFinite(row.lat) ||
    Math.abs(row.lat) > 90 ||
    typeof row.lng !== "number" ||
    !Number.isFinite(row.lng) ||
    Math.abs(row.lng) > 180 ||
    !calendarDate(row.date) ||
    (row.endDate != null &&
      (!calendarDate(row.endDate) || row.endDate < row.date))
  )
    return;
  return {
    id: row.id,
    title: row.title.trim(),
    description: typeof row.description === "string" ? row.description : "",
    city: row.city.trim(),
    lat: row.lat,
    lng: row.lng,
    date: row.date,
    ...(row.endDate ? { endDate: row.endDate } : {}),
  };
}

async function cityDates() {
  const { value } = await getState("date-albums");
  const records = new Map<string, DateAlbumRecord>();
  let partial = value != null && !Array.isArray(value);
  for (const item of Array.isArray(value) ? value : []) {
    const record = dateRecord(item);
    if (record) records.set(record.id, record);
    else partial = true;
  }
  const dates = await Promise.all(
    [...records.values()].map(async (record): Promise<DatedEntry> => {
      const { id, title, description } = record;
      const entry: DatedEntry = {
        ...record,
        places: [record.city],
        tripAlbum: { id, title, description },
        cover: "",
        photos: [],
      };
      try {
        const { cover, photos } = await readAlbum(tripAlbumPrefix(id));
        return { ...entry, cover, photos };
      } catch {
        partial = true;
        return entry;
      }
    }),
  );
  dates.sort((a, b) => b.date.localeCompare(a.date));
  return { dates, partial };
}

export async function readAtlasCatalog(
  journal: Journal,
): Promise<AtlasCatalog> {
  const [primary, trips, city] = await Promise.allSettled([
    readPrimary(journal),
    archivedAlbums(),
    cityDates(),
  ]);
  const primaryTrip = trips.status === "fulfilled" && trips.value.primary;
  const albums: AtlasEntry[] = [];
  if (primary.status === "fulfilled" && primary.value) {
    albums.push(
      primaryTrip ? { ...primary.value, ...tripInfo(primaryTrip) } : primary.value,
    );
  }
  if (trips.status === "fulfilled") albums.push(...trips.value.albums);
  const dates = city.status === "fulfilled" ? city.value.dates : [];
  const partial =
    primary.status === "rejected" ||
    trips.status === "rejected" ||
    trips.value.partial ||
    city.status === "rejected" ||
    city.value.partial;
  return partial ? { albums, dates, partial: true } : { albums, dates };
}
