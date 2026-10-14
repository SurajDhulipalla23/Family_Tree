import assert from "node:assert/strict";
import { test } from "node:test";
import { currentName, toPlaces, type GeoResult } from "./geocode.ts";

const r = (name: string, admin1: string | undefined, country: string | undefined, feature_code = "PPL", latitude = 1.23456, longitude = 2.34567): GeoResult => ({
  name,
  admin1,
  country,
  feature_code,
  latitude,
  longitude,
});

test("labels read City, State, Country", () => {
  assert.equal(toPlaces([r("Hyderabad", "Telangana", "India")])[0].label, "Hyderabad, Telangana, India");
});

test("a name is not repeated when the city, state or country share it", () => {
  assert.equal(toPlaces([r("New York", "New York", "United States")])[0].label, "New York, United States");
  assert.equal(toPlaces([r("Singapore", undefined, "Singapore", "PPLC")])[0].label, "Singapore");
  assert.equal(toPlaces([r("India", undefined, "India", "PCLI")])[0].label, "India");
});

test("airports and other non-places are left out", () => {
  const places = toPlaces([r("Vijayawada", "Andhra Pradesh", "India", "PPL"), r("Vijayawada Airport", "Andhra Pradesh", "India", "AIRP")]);
  assert.deepEqual(places.map((p) => p.label), ["Vijayawada, Andhra Pradesh, India"]);
});

test("only the rough area is kept (about 1 km)", () => {
  const [p] = toPlaces([r("Dublin", "Leinster", "Ireland", "PPLC", 53.33306, -6.24889)]);
  assert.deepEqual([p.lat, p.lng], [53.33, -6.25]);
});

test("identical labels appear once and the list is capped", () => {
  const many = Array.from({ length: 12 }, (_, i) => r(`Town ${i}`, "State", "Country"));
  assert.equal(toPlaces([r("Sy", "Grand Est", "France"), r("Sy", "Grand Est", "France"), ...many]).length, 6);
  assert.equal(toPlaces([r("Sy", "Grand Est", "France"), r("Sy", "Grand Est", "France")]).length, 1);
});

test("an old city name also looks up the current one", () => {
  assert.equal(currentName("Bangalore"), "Bengaluru");
  assert.equal(currentName("banga"), "Bengaluru");
  assert.equal(currentName("Bombay, India"), "Mumbai");
  assert.equal(currentName("Ban"), null); // too short to guess from
  assert.equal(currentName("Chicago"), null);
});
