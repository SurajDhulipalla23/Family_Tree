"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { Avatar } from "@/components/Avatar";
import { useFamily } from "@/components/FamilyProvider";
import { initials } from "@/lib/family";
import type { Person } from "@/lib/types";

type Place = { key: string; lat: number; lng: number; label: string; people: Person[] };
/** Places close enough on screen at the current zoom to share one pin. */
type Cluster = { key: string; lat: number; lng: number; places: Place[]; people: Person[] };

const CLUSTER_PX = 46;

// Keep pins clear of the places panel, which floats over the map's left side on wide screens.
function fitPadding(): L.FitBoundsOptions {
  const wide = typeof window !== "undefined" && window.innerWidth >= 768;
  return { paddingTopLeft: [wide ? 360 : 40, wide ? 60 : 120], paddingBottomRight: [60, 60] };
}

// OpenStreetMap's standard tiles: free and keyless for light use like a family app.
// Dark mode re-tints them with a CSS filter (see .ft-dark-tiles in globals.css).
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function markerIcon(cluster: Cluster, highlight: boolean) {
  const first = cluster.people[0];
  const face = first.photo_url
    ? `<img src="${escape(first.photo_url)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:9999px" />`
    : `<span style="font-family:var(--font-geist),sans-serif;font-weight:600;font-size:14px;letter-spacing:-0.02em">${escape(initials(first.full_name))}</span>`;
  const count =
    cluster.people.length > 1
      ? `<span style="position:absolute;top:-4px;right:-6px;min-width:20px;height:20px;padding:0 5px;border-radius:9999px;background:var(--accent);color:var(--accent-ink);font:600 11px/20px var(--font-geist),sans-serif;text-align:center;box-shadow:0 0 0 2px var(--surface)">${cluster.people.length}</span>`
      : "";
  const ring = highlight ? "var(--ink)" : "var(--surface)";
  return L.divIcon({
    className: "ft-marker",
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -22],
    html: `<div style="position:relative;width:44px;height:44px;border-radius:9999px;display:flex;align-items:center;justify-content:center;background:var(--accent-soft);color:var(--accent);box-shadow:0 0 0 3px ${ring},0 4px 12px rgba(0,0,0,.25)">${face}${count}</div>`,
  });
}

const darkQuery = "(prefers-color-scheme: dark)";
function subscribeDark(cb: () => void) {
  const mq = window.matchMedia(darkQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function usePrefersDark() {
  return useSyncExternalStore(subscribeDark, () => window.matchMedia(darkQuery).matches, () => false);
}

function useZoom(map: L.Map | null) {
  return useSyncExternalStore(
    (cb) => {
      map?.on("zoomend", cb);
      return () => void map?.off("zoomend", cb);
    },
    () => map?.getZoom() ?? 2,
    () => 2,
  );
}

export default function MapView() {
  const { people, select, me } = useFamily();
  const dark = usePrefersDark();
  const focus = useSearchParams().get("focus");
  const [map, setMap] = useState<L.Map | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const markers = useRef(new Map<string, L.Marker>());

  const places = useMemo(() => {
    const groups = new Map<string, Place>();
    for (const p of people) {
      if (p.lat === null || p.lng === null) continue;
      const key = `${p.lat.toFixed(2)},${p.lng.toFixed(2)}`;
      const g = groups.get(key);
      if (g) g.people.push(p);
      else groups.set(key, { key, lat: p.lat, lng: p.lng, label: p.location_name ?? "", people: [p] });
    }
    return [...groups.values()].sort((a, b) => b.people.length - a.people.length || a.label.localeCompare(b.label));
  }, [people]);

  const zoom = useZoom(map);
  const clusters = useMemo(() => {
    const out: { cluster: Cluster; pt: L.Point | null }[] = [];
    // Biggest places first, so they anchor their cluster.
    for (const place of places) {
      const pt = map ? map.project([place.lat, place.lng], zoom) : null;
      const hit = pt && out.find((c) => c.pt && c.pt.distanceTo(pt) < CLUSTER_PX);
      if (hit) {
        hit.cluster.places.push(place);
        hit.cluster.people.push(...place.people);
        hit.cluster.key += `|${place.key}`;
      } else {
        out.push({
          cluster: { key: place.key, lat: place.lat, lng: place.lng, places: [place], people: [...place.people] },
          pt,
        });
      }
    }
    return out.map((c) => c.cluster);
  }, [map, zoom, places]);

  const unplaced = people.filter((p) => p.lat === null);
  const countries = new Set(places.map((pl) => pl.label.split(",").pop()?.trim()).filter(Boolean));

  function openPopupFor(place: Place) {
    // Wait a beat for clusters to re-split at the new zoom before opening the pin.
    setTimeout(() => markers.current.get(place.key)?.openPopup(), 60);
  }

  function goTo(place: Place, targetZoom = 9) {
    if (!map) return;
    map.flyTo([place.lat, place.lng], Math.max(map.getZoom(), targetZoom), { duration: 0.8 });
    map.once("moveend", () => openPopupFor(place));
    setPanelOpen(false);
  }

  // Deep link from a card's "On map" button.
  const handledFocus = useRef<string | null>(null);
  useEffect(() => {
    if (!map || !focus || handledFocus.current === focus) return;
    const place = places.find((pl) => pl.people.some((p) => p.id === focus));
    if (!place) return;
    handledFocus.current = focus;
    map.setView([place.lat, place.lng], 9);
    openPopupFor(place);
  }, [map, focus, places]);

  return (
    <div className="relative flex flex-1">
      <MapContainer
        center={[25, 10]}
        zoom={2}
        minZoom={1}
        worldCopyJump
        className="z-0 flex-1"
        ref={setMap}
        zoomControl={false}
      >
        <TileLayer key={dark ? "dark" : "light"} url={TILES} attribution={ATTRIBUTION} maxZoom={19} className={dark ? "ft-dark-tiles" : "ft-light-tiles"} />
        <FitToPlaces places={places} skip={!!focus} />
        {clusters.map((cluster) => (
          <Marker
            key={cluster.key}
            position={[cluster.lat, cluster.lng]}
            icon={markerIcon(cluster, !!me && cluster.people.some((p) => p.id === me.id))}
            ref={(m) => {
              if (m) markers.current.set(cluster.key, m);
              else markers.current.delete(cluster.key);
            }}
            eventHandlers={
              cluster.places.length > 1
                ? {
                    click: () =>
                      map?.fitBounds(L.latLngBounds(cluster.places.map((p) => [p.lat, p.lng])), {
                        ...fitPadding(),
                        maxZoom: 12,
                      }),
                  }
                : undefined
            }
          >
            {cluster.places.length === 1 && (
              <Popup>
                <p className="mb-2 text-xs font-medium text-ink-3">{cluster.places[0].label}</p>
                <ul className="max-h-60 min-w-48 space-y-0.5 overflow-x-hidden overflow-y-auto">
                  {cluster.people.map((p) => (
                    <li key={p.id}>
                      <button
                        onClick={() => select(p.id)}
                        className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-surface-2"
                      >
                        <Avatar person={p} size={30} />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-ink">{p.full_name}</span>
                          {p.headline && <span className="block truncate text-xs text-ink-3">{p.headline}</span>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </Popup>
            )}
          </Marker>
        ))}
      </MapContainer>

      <div className="pointer-events-none absolute inset-x-3 top-3 z-[500] flex flex-col items-start gap-2 md:right-auto md:w-80">
        <div className="pointer-events-auto w-full rounded-2xl border border-line bg-surface/95 shadow-lift backdrop-blur">
          <button
            className="flex w-full items-center justify-between px-4 py-3 text-left md:cursor-default"
            onClick={() => setPanelOpen((o) => !o)}
          >
            <span>
              <span className="block font-display text-lg leading-tight">
                {places.length === 0 ? "No one on the map yet" : `${countries.size} ${countries.size === 1 ? "country" : "countries"}, ${places.length} ${places.length === 1 ? "place" : "places"}`}
              </span>
              <span className="text-xs text-ink-3">
                {people.length - unplaced.length} of {people.length} people have added where they live
              </span>
            </span>
            <span className="text-ink-3 md:hidden">{panelOpen ? "▴" : "▾"}</span>
          </button>
          <div className={`${panelOpen ? "block" : "hidden"} max-h-[55vh] overflow-y-auto border-t border-line md:block md:max-h-[calc(100dvh-14rem)]`}>
            <ul className="py-1">
              {places.map((place) => (
                <li key={place.key}>
                  <button onClick={() => goTo(place)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-surface-2">
                    <span className="flex -space-x-2">
                      {place.people.slice(0, 3).map((p) => (
                        <Avatar key={p.id} person={p} size={26} className="ring-2 ring-surface" />
                      ))}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{place.label}</span>
                    </span>
                    <span className="text-xs text-ink-3">{place.people.length}</span>
                  </button>
                </li>
              ))}
            </ul>
            {unplaced.length > 0 && (
              <div className="border-t border-line px-4 py-3">
                <p className="text-xs font-medium text-ink-3">Not on the map yet</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {unplaced.map((p) => (
                    <button key={p.id} onClick={() => select(p.id)} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs hover:bg-line">
                      {p.full_name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function FitToPlaces({ places, skip }: { places: Place[]; skip: boolean }) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || skip || places.length === 0) return;
    done.current = true;
    if (places.length === 1) {
      map.setView([places[0].lat, places[0].lng], 5);
    } else {
      map.fitBounds(L.latLngBounds(places.map((p) => [p.lat, p.lng])), { ...fitPadding(), maxZoom: 5 });
    }
  }, [map, places, skip]);
  return null;
}
