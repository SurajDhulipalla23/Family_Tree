"use client";

import dynamic from "next/dynamic";

// Leaflet touches `window` on import, so the map only renders in the browser.
const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="flex flex-1 items-center justify-center text-ink-3">Loading map…</div>,
});

export function MapLoader() {
  return <MapView />;
}
