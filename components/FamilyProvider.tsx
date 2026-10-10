"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { buildGraph, loadAccess, loadFamily, type FamilyGraph } from "@/lib/family";
import type { FamilyInfo, Person, Relationship } from "@/lib/types";

type FamilyContextValue = {
  supabase: SupabaseClient;
  userId: string;
  email: string | null;
  family: FamilyInfo;
  /** Admins can pause joining, replace the invite link, and remove members. */
  isAdmin: boolean;
  /** Names on the admins' cards, for "ask an admin" messages. */
  adminNames: string[];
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
  family: initialFamily,
  initialAdminIds,
  initialPeople,
  initialRelationships,
  children,
}: {
  userId: string;
  email: string | null;
  family: FamilyInfo;
  initialAdminIds: string[];
  initialPeople: Person[];
  initialRelationships: Relationship[];
  children: React.ReactNode;
}) {
  const [supabase] = useState(createClient);
  const [family, setFamily] = useState(initialFamily);
  const [adminIds, setAdminIds] = useState(initialAdminIds);
  const [people, setPeople] = useState(initialPeople);
  const [relationships, setRelationships] = useState(initialRelationships);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [data, access] = await Promise.all([loadFamily(supabase), loadAccess(supabase)]);
    setPeople(data.people);
    setRelationships(data.relationships);
    if (access) {
      setFamily(access.family);
      setAdminIds(access.adminIds);
    } else {
      // An admin removed this account. Leave the tree instead of showing it empty.
      window.location.assign(window.location.origin);
    }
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
    // Also catch up when someone comes back to the tab. This is what notices that an
    // admin removed this account, since a removed account is sent no more changes.
    const onVisible = () => {
      if (document.visibilityState === "visible") schedule();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [supabase, refresh]);

  const graph = useMemo(() => buildGraph(people, relationships), [people, relationships]);
  const me = useMemo(() => people.find((p) => p.owner_id === userId), [people, userId]);
  const isAdmin = adminIds.includes(userId);
  const adminNames = useMemo(
    () => people.filter((p) => p.owner_id && adminIds.includes(p.owner_id)).map((p) => p.full_name),
    [people, adminIds],
  );

  // Close the drawer if the open card gets deleted.
  const visibleSelectedId = selectedId && graph.byId.has(selectedId) ? selectedId : null;

  const value = useMemo<FamilyContextValue>(
    () => ({
      supabase,
      userId,
      email,
      family,
      isAdmin,
      adminNames,
      people,
      relationships,
      graph,
      me,
      refresh,
      selectedId: visibleSelectedId,
      select: setSelectedId,
    }),
    [supabase, userId, email, family, isAdmin, adminNames, people, relationships, graph, me, refresh, visibleSelectedId],
  );

  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
}
