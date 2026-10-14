export type Place = {
  label: string;
  lat: number;
  lng: number;
};

/** One match from the Open-Meteo geocoding API (which serves the GeoNames database). */
export type GeoResult = {
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  country?: string;
  /** GeoNames type, e.g. PPL (town), PPLC (capital), ADM1 (state), PCLI (country), AIRP (airport). */
  feature_code?: string;
};

// Open-Meteo's geocoding API is free for non-commercial sites, needs no key, and allows
// requests straight from the browser. Terms: https://open-meteo.com/en/terms
const SEARCH_URL = "https://geocoding-api.open-meteo.com/v1/search";

// ~1 km precision: enough to place someone on a world map without pinpointing a home.
const round = (n: number) => Math.round(n * 100) / 100;

// Towns and cities, states and regions, countries. Leaves out airports, parks, and so on.
const isPlace = (code: string | undefined) => !code || /^(PPL|ADM|PCL)/.test(code);

/** Turns raw matches into the short list shown under the field: "City, State, Country". */
export function toPlaces(results: GeoResult[], limit = 6): Place[] {
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const r of results) {
    if (!isPlace(r.feature_code)) continue;
    const parts = [r.name, r.admin1 !== r.name ? r.admin1 : undefined, r.country !== r.name ? r.country : undefined].filter(
      (s): s is string => !!s,
    );
    const label = parts.join(", ");
    if (!label || seen.has(label)) continue;
    seen.add(label);
    places.push({ label, lat: round(r.latitude), lng: round(r.longitude) });
    if (places.length === limit) break;
  }
  return places;
}

// The database only knows cities by their current names, but plenty of people still say
// the old one. Typing an old name (or the start of it) also looks up the new one.
const RENAMED: Record<string, string> = {
  allahabad: "Prayagraj",
  bangalore: "Bengaluru",
  baroda: "Vadodara",
  benares: "Varanasi",
  bombay: "Mumbai",
  calcutta: "Kolkata",
  calicut: "Kozhikode",
  cochin: "Kochi",
  gurgaon: "Gurugram",
  madras: "Chennai",
  mangalore: "Mangaluru",
  mysore: "Mysuru",
  peking: "Beijing",
  pondicherry: "Puducherry",
  poona: "Pune",
  rangoon: "Yangon",
  saigon: "Ho Chi Minh City",
  trivandrum: "Thiruvananthapuram",
};

/** The current name to look up as well, when what was typed looks like a city's old name. */
export function currentName(query: string): string | null {
  const typed = query.split(",")[0].trim().toLowerCase();
  if (typed.length < 4) return null;
  const old = Object.keys(RENAMED).find((name) => name.startsWith(typed));
  return old ? RENAMED[old] : null;
}

async function lookUp(name: string, signal?: AbortSignal): Promise<GeoResult[]> {
  const url = new URL(SEARCH_URL);
  url.searchParams.set("name", name);
  url.searchParams.set("count", "10");
  url.searchParams.set("language", "en");
  url.searchParams.set("format", "json");

  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("Place search is unavailable right now");
  const json: { results?: GeoResult[] } = await res.json();
  return json.results ?? [];
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const renamed = currentName(query);
  const [typed, current] = await Promise.all([lookUp(query, signal), renamed ? lookUp(renamed, signal) : []]);
  // Someone typing "Bangalore" almost certainly means Bengaluru, so that comes first.
  return toPlaces([...current.slice(0, 2), ...typed]);
}
