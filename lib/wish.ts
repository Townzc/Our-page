import type { CityResult } from "./city-search-types";

export type WishPlace = {
  city: string;
  lat: number;
  lng: number;
  cityId?: string;
  region?: string;
  country?: string;
};

export type Wish = Partial<WishPlace> & {
  id: string;
  text: string;
  done: boolean;
  hearts: string[];
};

export type LocatedWish = Wish & WishPlace;

export function hasWishLocation(wish: Wish): wish is LocatedWish {
  return Boolean(
    wish.city?.trim() &&
      typeof wish.lat === "number" &&
      Number.isFinite(wish.lat) &&
      Math.abs(wish.lat) <= 90 &&
      typeof wish.lng === "number" &&
      Number.isFinite(wish.lng) &&
      Math.abs(wish.lng) <= 180,
  );
}

export function wishPlace(city: CityResult): WishPlace {
  return { city: city.city, cityId: city.id, lat: city.lat, lng: city.lng, region: city.region, country: city.country };
}
