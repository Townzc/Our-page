import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import type { CityResult, CitySearchResponse } from "./city-search-types";

type Row = [string, string, string, string, number, number, string[]];
type Place = { row: Row; names: string[] };

const countries = new Intl.DisplayNames("zh-CN", { type: "region" });
const englishCountries = new Intl.DisplayNames("en", { type: "region" });
let indexPromise: Promise<Place[]> | undefined;

function normalize(text: string) {
  return text.normalize("NFKD").toLowerCase().replace(/\p{M}|[^\p{L}\p{N}]/gu, "");
}

async function loadIndex(): Promise<Place[]> {
  const data = await readFile(path.join(process.cwd(), "data", "city-search.json.gz"));
  const rows: Row[] = JSON.parse(gunzipSync(data).toString("utf8"));
  return rows.map((row) => ({
    row,
    names: [...new Set([row[1], ...row[6]].map(normalize).filter(Boolean))],
  }));
}

function display([id, city, region, iso, lat, lng]: Row): CityResult {
  return { id, city, region, country: countries.of(iso) || iso, lat, lng };
}

export async function searchCities(query: string): Promise<CitySearchResponse> {
  const [name, qualifier] = query.trim().split(/[,，]/, 2).map(normalize);
  if (!name || name.length > 80) return { cities: [] };
  indexPromise ??= loadIndex().catch((err) => {
    indexPromise = undefined;
    throw err;
  });
  const exact: Place[] = [];
  const prefix: Place[] = [];
  const index = await indexPromise;
  for (const place of index) {
    const qualifies = place.names.some((term) => term.startsWith(name));
    if (!qualifies) continue;
    if (qualifier) {
      const [, , region, iso] = place.row;
      const areas = [region, iso, countries.of(iso) || "", englishCountries.of(iso) || ""];
      if (!areas.some((area) => normalize(area).includes(qualifier))) continue;
    }
    if (place.names.includes(name)) exact.push(place);
    else if (prefix.length < 8) prefix.push(place);
  }
  const cities = [...exact, ...prefix].slice(0, 8).map((place) => display(place.row));
  return exact.length === 1 ? { cities, suggested: cities[0] } : { cities };
}
