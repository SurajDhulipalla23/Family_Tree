import type { SupabaseClient } from "@supabase/supabase-js";
import type { FamilyInfo, Person, Relationship, RelationChoice } from "./types";

const PAGE_SIZE = 1000;

// PostgREST caps responses at 1000 rows by default, so page through big families.
async function fetchAll<T>(supabase: SupabaseClient, table: string, order: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(order)
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data as T[]));
    if (data.length < PAGE_SIZE) return rows;
  }
}

export async function loadFamily(supabase: SupabaseClient) {
  const [people, relationships] = await Promise.all([
    fetchAll<Person>(supabase, "people", "created_at"),
    fetchAll<Relationship>(supabase, "relationships", "created_at"),
  ]);
  return { people, relationships };
}

/** The family's settings and who its admins are. Null once this account is no longer a member. */
export async function loadAccess(supabase: SupabaseClient) {
  const [{ data: family, error }, { data: admins }] = await Promise.all([
    supabase.from("family").select("name, join_code, joining_open").maybeSingle<FamilyInfo>(),
    supabase.from("members").select("user_id").eq("is_admin", true),
  ]);
  // A failed request is not the same as "no longer a member".
  if (error) throw new Error(error.message);
  return family ? { family, adminIds: (admins ?? []).map((m) => m.user_id as string) } : null;
}

export type FamilyGraph = {
  byId: Map<string, Person>;
  parentsOf: (id: string) => string[];
  childrenOf: (id: string) => string[];
  partnersOf: (id: string) => string[];
  siblingsOf: (id: string) => string[];
};

export function buildGraph(people: Person[], relationships: Relationship[]): FamilyGraph {
  const byId = new Map(people.map((p) => [p.id, p]));
  const parents = new Map<string, string[]>();
  const children = new Map<string, string[]>();
  const partners = new Map<string, string[]>();
  const push = (m: Map<string, string[]>, k: string, v: string) => {
    const list = m.get(k);
    if (list) list.push(v);
    else m.set(k, [v]);
  };

  for (const r of relationships) {
    if (!byId.has(r.person_a) || !byId.has(r.person_b)) continue;
    if (r.kind === "parent") {
      push(parents, r.person_b, r.person_a);
      push(children, r.person_a, r.person_b);
    } else {
      push(partners, r.person_a, r.person_b);
      push(partners, r.person_b, r.person_a);
    }
  }

  const parentsOf = (id: string) => parents.get(id) ?? [];
  const childrenOf = (id: string) => children.get(id) ?? [];
  const partnersOf = (id: string) => partners.get(id) ?? [];
  const siblingsOf = (id: string) => {
    const set = new Set<string>();
    for (const p of parentsOf(id)) for (const c of childrenOf(p)) if (c !== id) set.add(c);
    return [...set];
  };

  return { byId, parentsOf, childrenOf, partnersOf, siblingsOf };
}

/**
 * Records that `subjectId` is `targetId`'s <relation>.
 * For a child, `otherParentId` (usually the target's partner) becomes the second parent.
 */
export async function linkPeople(
  supabase: SupabaseClient,
  graph: FamilyGraph,
  subjectId: string,
  relation: RelationChoice,
  targetId: string,
  otherParentId?: string | null,
) {
  const rows: { kind: "parent" | "partner"; person_a: string; person_b: string }[] = [];

  switch (relation) {
    case "parent":
      rows.push({ kind: "parent", person_a: subjectId, person_b: targetId });
      break;
    case "child":
      rows.push({ kind: "parent", person_a: targetId, person_b: subjectId });
      if (otherParentId && otherParentId !== subjectId) {
        rows.push({ kind: "parent", person_a: otherParentId, person_b: subjectId });
      }
      break;
    case "partner":
      rows.push({ kind: "partner", person_a: subjectId, person_b: targetId });
      break;
    case "sibling": {
      const theirs = graph.parentsOf(targetId);
      const mine = graph.parentsOf(subjectId);
      if (theirs.length === 0 && mine.length === 0) {
        const name = graph.byId.get(targetId)?.full_name ?? "them";
        throw new Error(
          `Siblings are connected through shared parents. Add a parent for ${name} first, then add the sibling as that parent's child.`,
        );
      }
      if (theirs.length > 0) {
        for (const p of theirs) {
          if (p !== subjectId) rows.push({ kind: "parent", person_a: p, person_b: subjectId });
        }
      } else {
        // The other way round: they have no parents in the tree yet, so they get this person's.
        for (const p of mine) {
          if (p !== targetId) rows.push({ kind: "parent", person_a: p, person_b: targetId });
        }
      }
      break;
    }
  }

  // Skip links that already exist so re-connecting is harmless.
  const existing = new Set<string>();
  if (relation !== "partner") {
    for (const p of graph.parentsOf(subjectId)) existing.add(`parent:${p}:${subjectId}`);
    for (const p of graph.parentsOf(targetId)) existing.add(`parent:${p}:${targetId}`);
  } else {
    for (const p of graph.partnersOf(subjectId)) existing.add(`partner:${p}`);
  }
  const fresh = rows.filter((r) =>
    r.kind === "parent"
      ? !existing.has(`parent:${r.person_a}:${r.person_b}`)
      : !existing.has(`partner:${r.person_b}`),
  );

  for (const row of fresh) {
    const { error } = await supabase.from("relationships").insert(row);
    if (error && error.code !== "23505") throw new Error(friendlyError(error.message));
  }
}

export function friendlyError(message: string) {
  if (message.includes("people_owner_id_key")) return "You already have a card of your own.";
  if (message.includes("row-level security")) return "You don't have permission to change that.";
  return message;
}

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Days in a month; Feb has 29 when the year is unknown. */
export function daysInMonth(month: number, year: number | null) {
  return new Date(year ?? 2000, month, 0).getDate();
}

/** "Mar 14, 1942", "Mar 14", "Mar 1942" or "1942", from whichever parts are known. */
export function formatBirthday(p: Pick<Person, "birth_year" | "birth_month" | "birth_day">, long = false) {
  const month = p.birth_month ? MONTHS[p.birth_month - 1] : null;
  const m = month && !long ? month.slice(0, 3) : month;
  if (m && p.birth_day) return p.birth_year ? `${m} ${p.birth_day}, ${p.birth_year}` : `${m} ${p.birth_day}`;
  if (m) return p.birth_year ? `${m} ${p.birth_year}` : m;
  return p.birth_year ? String(p.birth_year) : null;
}

export function lifespan(
  p: Pick<Person, "birth_year" | "birth_month" | "birth_day" | "deceased" | "death_year">,
  long = false,
) {
  const born = formatBirthday(p, long);
  if (p.deceased && p.death_year) return born ? `${born} – ${p.death_year}` : `Passed away ${p.death_year}`;
  if (p.deceased) return born ? `${long ? "Born" : "b."} ${born} · passed away` : "Passed away";
  if (born) return long ? `Born ${born}` : `b. ${born}`;
  return null;
}

export function shortPlace(locationName: string | null) {
  if (!locationName) return null;
  const parts = locationName.split(",").map((s) => s.trim());
  return parts.length > 2 ? `${parts[0]}, ${parts[parts.length - 1]}` : locationName;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** True when the family's name already says "tree", e.g. "Our Family Tree". */
export function namedAsTree(familyName: string) {
  return /\btree$/i.test(familyName.trim());
}

/** "The Bennett Family tree", but "Our Family Tree" stays as it is. */
export function treeTitle(familyName: string) {
  return namedAsTree(familyName) ? familyName.trim() : `${familyName.trim()} tree`;
}

export function canEdit(person: Person, userId: string) {
  return person.owner_id === null || person.owner_id === userId;
}
