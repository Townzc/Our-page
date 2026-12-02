export type CityResult = {
  id: string;
  city: string;
  region: string;
  country: string;
  lat: number;
  lng: number;
};

export type CitySearchResponse = {
  cities: CityResult[];
  suggested?: CityResult;
};
