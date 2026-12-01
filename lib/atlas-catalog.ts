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
export type AtlasCatalog = { albums: AtlasEntry[]; partial?: boolean };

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

async function readTrip(trip: Trip): Promise<AtlasEntry> {
  const { cover, photos } = await readAlbum(tripAlbumPrefix(trip.id));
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
    cover,
    photos,
    tripAlbum,
  };
}

async function archivedAlbums(): Promise<AtlasCatalog> {
  const { value } = await getState("trips");
  const trips: Trip[] = Array.isArray(value) ? value : [];
  const unique = new Map<string, Trip>();
  for (const trip of trips) {
    if (
      trip?.footprint?.city &&
      typeof trip.id === "string" &&
      trip.id !== "primary"
    ) {
      unique.set(trip.id, trip);
    }
  }
  const entries = await Promise.allSettled([...unique.values()].map(readTrip));
  const albums = entries.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : [],
  );
  return albums.length === entries.length
    ? { albums }
    : { albums, partial: true };
}

export async function readAtlasCatalog(
  journal: Journal,
): Promise<AtlasCatalog> {
  const [primary, trips] = await Promise.allSettled([
    readPrimary(journal),
    archivedAlbums(),
  ]);
  const albums =
    primary.status === "fulfilled" && primary.value ? [primary.value] : [];
  if (trips.status === "fulfilled") albums.push(...trips.value.albums);
  if (
    primary.status === "rejected" ||
    trips.status === "rejected" ||
    trips.value.partial
  ) {
    return { albums, partial: true };
  }
  return { albums };
}
