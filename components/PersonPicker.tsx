"use client";

import { useMemo, useState } from "react";
import { shortPlace } from "@/lib/family";
import type { Person } from "@/lib/types";
import { Avatar } from "./Avatar";
import { SearchIcon } from "./Icons";

export function matchesQuery(p: Person, q: string) {
  const hay = `${p.full_name} ${p.nickname ?? ""} ${p.location_name ?? ""} ${p.headline ?? ""}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

export function PersonPicker({
  people,
  selectedId,
  onSelect,
  placeholder = "Search by name or place",
  autoFocus = false,
}: {
  people: Person[];
  selectedId: string | null;
  onSelect: (p: Person) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const list = q.trim() ? people.filter((p) => matchesQuery(p, q)) : people;
    return [...list].sort((a, b) => a.full_name.localeCompare(b.full_name)).slice(0, 50);
  }, [people, q]);

  return (
    <div>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
        <input className="field pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} autoFocus={autoFocus} />
      </div>
      <ul className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-line bg-surface">
        {results.length === 0 && <li className="px-3 py-4 text-center text-sm text-ink-3">Nobody matches that.</li>}
        {results.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => onSelect(p)}
              className={`flex w-full items-center gap-3 px-3 py-2 text-left ${
                p.id === selectedId ? "bg-accent-soft" : "hover:bg-surface-2"
              }`}
            >
              <Avatar person={p} size={32} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{p.full_name}</span>
                <span className="block truncate text-xs text-ink-3">
                  {[p.headline, shortPlace(p.location_name)].filter(Boolean).join(" · ") || " "}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
