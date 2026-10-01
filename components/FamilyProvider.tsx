"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { buildGraph, loadFamily, type FamilyGraph } from "@/lib/family";
import type { FamilyInfo, Person, Relationship } from "@/lib/types";

type FamilyContextValue = {
  supabase: SupabaseClient;
  userId: string;
  email: string | null;
  family: FamilyInfo;
  people: Person[];
  relationships: Relationship[];
  graph: FamilyGraph;
  me: Person | undefined;
  refresh: () => Promise<void>;
  selectedId: string | null;
  select: (id: string | null) => void;
};

const FamilyContext = createContext<FamilyContextValue | null>(null);

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error("useFamily must be used inside <FamilyProvider>");
  return ctx;
}

export function FamilyProvider({
  userId,
  email,
  family,
  initialPeople,
  initialRelationships,
  children,
}: {
  userId: string;
  email: string | null;
  family: FamilyInfo;
  initialPeople: Person[];
  initialRelationships: Relationship[];
  children: React.ReactNode;
}) {
  const [supabase] = useState(createClient);
  const [people, setPeople] = useState(initialPeople);
  const [relationships, setRelationships] = useState(initialRelationships);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const data = await loadFamily(supabase);
    setPeople(data.people);
    setRelationships(data.relationships);
  }, [supabase]);

  // Pick up cards and links that other relatives add while this page is open.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const schedule = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void refresh().catch(() => {}), 400);
    };
    const channel = supabase
      .channel("family-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "people" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "relationships" }, schedule)
      .subscribe();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [supabase, refresh]);

  const graph = useMemo(() => buildGraph(people, relationships), [people, relationships]);
  const me = useMemo(() => people.find((p) => p.owner_id === userId), [people, userId]);

  // Close the drawer if the open card gets deleted.
  const visibleSelectedId = selectedId && graph.byId.has(selectedId) ? selectedId : null;

  const value = useMemo<FamilyContextValue>(
    () => ({
      supabase,
      userId,
      email,
      family,
      people,
      relationships,
      graph,
      me,
      refresh,
      selectedId: visibleSelectedId,
      select: setSelectedId,
    }),
    [supabase, userId, email, family, people, relationships, graph, me, refresh, visibleSelectedId],
  );

  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
}
