"use client";

import { useEffect, useId, useRef, useState } from "react";
import { searchPlaces, type Place } from "@/lib/geocode";
import { PinIcon } from "./Icons";

export type LocationValue = {
  location_name: string | null;
  lat: number | null;
  lng: number | null;
};

export function LocationInput({
  value,
  onChange,
  placeholder = "Start typing a city…",
}: {
  value: LocationValue;
  onChange: (v: LocationValue) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState(value.location_name ?? "");
  const [results, setResults] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "none">("idle");
  const listId = useId();
  const typed = useRef(false);

  useEffect(() => {
    if (!typed.current) return;
    const q = text.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const t = setTimeout(async () => {
      setStatus("loading");
      try {
        const places = await searchPlaces(q, controller.signal);
        setResults(places);
        setActive(0);
        setOpen(true);
        setStatus(places.length === 0 ? "none" : "idle");
      } catch (e) {
        if ((e as Error).name !== "AbortError") setStatus("error");
      }
    }, 350);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [text]);

  function choose(place: Place) {
    typed.current = false;
    setText(place.label);
    setOpen(false);
    setResults([]);
    onChange({ location_name: place.label, lat: place.lat, lng: place.lng });
  }

  const unplaced = text.trim() !== "" && value.lat === null;

  return (
    <div className="relative">
      <div className="relative">
        <PinIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
        <input
          className="field pl-9"
          value={text}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          onChange={(e) => {
            typed.current = true;
            setText(e.target.value);
            if (e.target.value.trim().length < 2) setResults([]);
            if (status === "none") setStatus("idle");
            onChange({ location_name: e.target.value.trim() || null, lat: null, lng: null });
          }}
          onFocus={() => results.length > 0 && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!open || results.length === 0) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => (a + 1) % results.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => (a - 1 + results.length) % results.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(results[active]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
      </div>
      {open && results.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-line bg-surface py-1 shadow-lift"
        >
          {results.map((p, i) => (
            <li
              key={p.label}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(p);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 text-sm ${i === active ? "bg-surface-2" : ""}`}
            >
              {p.label}
            </li>
          ))}
          <li aria-hidden className="border-t border-line px-3 pt-2 pb-1 text-[11px] text-ink-3">
            Place names from GeoNames, via Open-Meteo
          </li>
        </ul>
      )}
      <p className="mt-1 text-xs text-ink-3">
        {status === "loading"
          ? "Searching…"
          : status === "error"
            ? "Place search is unavailable right now. You can still type the name."
            : status === "none" && unplaced
              ? "No place found by that name. Check the spelling, or try the nearest city."
              : unplaced
                ? "Pick a place from the list so it shows up on the map."
              : "A city is plenty. Only the rough area is saved."}
      </p>
    </div>
  );
}
