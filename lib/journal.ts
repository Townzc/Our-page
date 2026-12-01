import "server-only";
export type Journal = {
  place?: {
    city: string;
    latin: string;
    region: string;
    lat: number;
    lng: number;
  };
  birthday: string;
  anniversary: string;
};
function monthDay(value: string | undefined) {
  if (!value || !/^\d{2}-\d{2}$/.test(value)) return "";
  const test = new Date("2024-" + value + "T00:00:00Z");
  return Number.isFinite(test.getTime()) &&
    test.toISOString().slice(5, 10) === value
    ? value
    : "";
}
export function journalSettings(): Journal {
  const city = process.env.ATLAS_FIRST_CITY?.trim();
  const coord = process.env.ATLAS_FIRST_COORDINATES?.split(",").map((x) =>
    Number(x.trim()),
  );
  const place =
    city &&
    coord?.length === 2 &&
    coord.every(Number.isFinite) &&
    Math.abs(coord[0]) <= 90 &&
    Math.abs(coord[1]) <= 180
      ? {
          city,
          latin: process.env.ATLAS_FIRST_LATIN || "",
          region: process.env.ATLAS_FIRST_REGION || "",
          lat: coord[0],
          lng: coord[1],
        }
      : undefined;
  return {
    place,
    birthday: monthDay(process.env.ATLAS_PARTNER_BIRTHDAY),
    anniversary: monthDay(process.env.ATLAS_ANNIVERSARY),
  };
}
