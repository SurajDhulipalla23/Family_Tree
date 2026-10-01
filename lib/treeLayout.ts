import dagre from "@dagrejs/dagre";
import type { Person, Relationship } from "./types";

export const PERSON_W = 220;
export const PERSON_H = 72;
const PARTNER_GAP = 40;
const UNION_SIZE = 8;

export type LaidOutNode = { id: string; x: number; y: number };
export type LaidOutEdge = {
  id: string;
  source: string;
  target: string;
  /** "partner" edges run sideways into the union dot; "child" edges run down. */
  kind: "partner" | "child";
  sourceHandle: "l" | "r" | "b";
  targetHandle: "l" | "r" | "t";
};

/**
 * Lays the family out top-to-bottom by generation.
 *
 * Partners are packed side by side into one "household" block, and dagre lays out
 * households rather than individuals. That keeps couples together and lets the
 * layout put children under their parents with few crossings. Each couple is joined
 * by a short line through a union dot in the gap between them; their children hang
 * off that dot.
 */
export function layoutTree(people: Person[], relationships: Relationship[]) {
  const ids = new Set(people.map((p) => p.id));
  const partnersOf = new Map<string, string[]>();
  const parentsOf = new Map<string, string[]>();
  const add = (m: Map<string, string[]>, k: string, v: string) => m.set(k, [...(m.get(k) ?? []), v]);

  for (const r of relationships) {
    if (!ids.has(r.person_a) || !ids.has(r.person_b)) continue;
    if (r.kind === "partner") {
      add(partnersOf, r.person_a, r.person_b);
      add(partnersOf, r.person_b, r.person_a);
    } else {
      add(parentsOf, r.person_b, r.person_a);
    }
  }

  // Households: connected groups of partners, ordered as a chain so each partner sits
  // next to the person they're linked to (e.g. A – X – B when X has two partners).
  const householdOf = new Map<string, string>();
  const households = new Map<string, string[]>();
  for (const p of people) {
    if (householdOf.has(p.id)) continue;
    const component: string[] = [];
    const stack = [p.id];
    const seen = new Set([p.id]);
    while (stack.length) {
      const id = stack.pop()!;
      component.push(id);
      for (const q of partnersOf.get(id) ?? []) {
        if (seen.has(q)) continue;
        seen.add(q);
        stack.push(q);
      }
    }
    const start = component.find((id) => (partnersOf.get(id)?.length ?? 0) <= 1) ?? component[0];
    const order: string[] = [];
    const visited = new Set<string>();
    const walk = (id: string) => {
      visited.add(id);
      order.push(id);
      for (const q of partnersOf.get(id) ?? []) if (!visited.has(q)) walk(q);
    };
    walk(start);
    const key = `h:${start}`;
    households.set(key, order);
    for (const id of order) householdOf.set(id, key);
  }

  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "TB", nodesep: 48, ranksep: 84, marginx: 40, marginy: 40 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const [key, members] of households) {
    g.setNode(key, { width: members.length * PERSON_W + (members.length - 1) * PARTNER_GAP, height: PERSON_H });
  }
  for (const [child, parents] of parentsOf) {
    for (const parent of parents) {
      const from = householdOf.get(parent)!;
      const to = householdOf.get(child)!;
      if (from !== to && !g.hasEdge(from, to)) g.setEdge(from, to, { weight: 1 });
    }
  }

  dagre.layout(g);

  // Place each person inside their household block (positions are top-left corners).
  const pos = new Map<string, { x: number; y: number }>();
  for (const [key, members] of households) {
    const n = g.node(key);
    const left = n.x - n.width / 2;
    members.forEach((id, i) => pos.set(id, { x: left + i * (PERSON_W + PARTNER_GAP), y: n.y - PERSON_H / 2 }));
  }

  const unions = new Map<string, LaidOutNode>();
  const edges: LaidOutEdge[] = [];
  const unionFor = (a: string, b: string) => {
    const [x, y] = [a, b].sort();
    const id = `u:${x}+${y}`;
    if (!unions.has(id)) {
      const [left, right] = pos.get(a)!.x <= pos.get(b)!.x ? [a, b] : [b, a];
      const pl = pos.get(left)!;
      const pr = pos.get(right)!;
      const midX = (pl.x + PERSON_W + pr.x) / 2;
      unions.set(id, { id, x: midX - UNION_SIZE / 2, y: pl.y + PERSON_H / 2 - UNION_SIZE / 2 });
      edges.push(
        { id: `${left}>${id}`, source: left, target: id, kind: "partner", sourceHandle: "r", targetHandle: "l" },
        { id: `${right}>${id}`, source: right, target: id, kind: "partner", sourceHandle: "l", targetHandle: "r" },
      );
    }
    return id;
  };

  // Every couple gets a union dot, even without children, so partnership is visible.
  for (const [a, list] of partnersOf) for (const b of list) if (a < b) unionFor(a, b);

  for (const [child, parents] of parentsOf) {
    const [a, b] = parents;
    const together = b !== undefined && (partnersOf.get(a) ?? []).includes(b);
    if (together) {
      const u = unionFor(a, b);
      edges.push({ id: `${u}>${child}`, source: u, target: child, kind: "child", sourceHandle: "b", targetHandle: "t" });
    } else {
      for (const p of parents) {
        edges.push({ id: `${p}>${child}`, source: p, target: child, kind: "child", sourceHandle: "b", targetHandle: "t" });
      }
    }
  }

  const persons: LaidOutNode[] = people.map((p) => ({ id: p.id, ...pos.get(p.id)! }));
  return { persons, unions: [...unions.values()], edges };
}

export const UNION_NODE_SIZE = UNION_SIZE;
