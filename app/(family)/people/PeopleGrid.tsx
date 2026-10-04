"use client";

import { useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { useFamily } from "@/components/FamilyProvider";
import { PinIcon, RelationIcon, SearchIcon } from "@/components/Icons";
import { matchesQuery } from "@/components/PersonPicker";
import { RelationDialog } from "@/components/RelationDialog";
import { lifespan, shortPlace } from "@/lib/family";

type Sort = "name" | "newest" | "place";

export function PeopleGrid() {
  const { people, select, userId, me } = useFamily();
  const [q, setQ] = useState("");
  const [relating, setRelating] = useState(false);
  const [sort, setSort] = useState<Sort>("name");

  const shown = useMemo(() => {
    const list = q.trim() ? people.filter((p) => matchesQuery(p, q)) : [...people];
    if (sort === "name") list.sort((a, b) => a.full_name.localeCompare(b.full_name));
    if (sort === "newest") list.sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (sort === "place") {
      const country = (s: string | null) => s?.split(",").pop()?.trim() ?? "~";
      list.sort(
        (a, b) =>
          country(a.location_name).localeCompare(country(b.location_name)) ||
          (a.location_name ?? "~").localeCompare(b.location_name ?? "~"),
      );
    }
    return list;
  }, [people, q, sort]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
          <input className="field pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names, places, jobs…" />
        </div>
        <select className="field w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort by">
          <option value="name">A–Z</option>
          <option value="newest">Recently added</option>
          <option value="place">By country</option>
        </select>
        {people.length > 1 && (
          <button className="btn-ghost" onClick={() => setRelating(true)}>
            <RelationIcon className="h-4 w-4" /> How are we related?
          </button>
        )}
      </div>
      {relating && <RelationDialog initialB={me?.id ?? null} onClose={() => setRelating(false)} />}

      {shown.length === 0 && <p className="mt-16 text-center text-ink-3">{people.length === 0 ? "No one here yet." : "Nobody matches that."}</p>}

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => {
          const span = lifespan(p);
          return (
            <li key={p.id}>
              <button
                onClick={() => select(p.id)}
                className={`flex h-full w-full flex-col rounded-2xl border bg-surface p-4 text-left shadow-card transition duration-150 hover:-translate-y-0.5 hover:shadow-lift ${
                  p.owner_id === userId ? "border-accent/70" : "border-line hover:border-edge"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Avatar person={p} size={52} className={p.deceased ? "grayscale-[40%]" : ""} />
                  <div className="min-w-0">
                    <p className="truncate font-display text-[17px] leading-tight">{p.full_name}</p>
                    <p className="truncate text-sm text-ink-2">{p.headline ?? (p.nickname ? `“${p.nickname}”` : "")}</p>
                  </div>
                </div>
                {p.bio && <p className="mt-3 line-clamp-3 text-sm text-ink-2">{p.bio}</p>}
                <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-ink-3">
                  <span className="flex min-w-0 items-center gap-1">
                    {p.location_name && (
                      <>
                        <PinIcon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{shortPlace(p.location_name)}</span>
                      </>
                    )}
                  </span>
                  {span && <span className="shrink-0">{span}</span>}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
