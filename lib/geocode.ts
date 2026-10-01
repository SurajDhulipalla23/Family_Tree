export type Place = {
  label: string;
  lat: number;
  lng: number;
};

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    city?: string;
    state?: string;
    country?: string;
    osm_key?: string;
    type?: string;
  };
};

// Photon (OpenStreetMap data, by Komoot) is free, keyless, and allows browser requests.
const PHOTON_URL = "https://photon.komoot.io/api/";

// ~1 km precision: enough to place someone on a world map without pinpointing a home.
const round = (n: number) => Math.round(n * 100) / 100;

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const url = new URL(PHOTON_URL);
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "6");
  url.searchParams.set("lang", "en");
  for (const tag of ["place:city", "place:town", "place:village", "place:hamlet", "place:suburb", "place:state", "place:country", "boundary:administrative"]) {
    url.searchParams.append("osm_tag", tag);
  }

  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("Place search is unavailable right now");
  const json: { features: PhotonFeature[] } = await res.json();

  const seen = new Set<string>();
  const places: Place[] = [];
  for (const f of json.features) {
    const { name, city, state, country } = f.properties;
    const parts = [name, city !== name ? city : undefined, state !== name ? state : undefined, country !== name ? country : undefined].filter(
      (s): s is string => !!s,
    );
    const label = parts.join(", ");
    if (!label || seen.has(label)) continue;
    seen.add(label);
    places.push({ label, lat: round(f.geometry.coordinates[1]), lng: round(f.geometry.coordinates[0]) });
  }
  return places;
}
