import type { FamilyGraph } from "./family";

/**
 * How one person is related to another. Cards don't record gender, so the words
 * are the neutral ones ("parent", "aunt/uncle", "niece/nephew").
 */
export type Kinship = {
  /** Completes "A is B's …". Null when they are linked but no everyday word fits. */
  term: string | null;
  /**
   * The people linking A to B, in order, A first and B last. A step holds two
   * people when a couple are the shared ancestors.
   */
  steps: string[][];
  /** True when they share an ancestor (or one descends from the other). */
  blood: boolean;
};

type Lineage = Map<string, { depth: number; via: string | null }>;

/** Everyone `start` descends from, with how many generations up, including `start` at 0. */
function lineage(graph: FamilyGraph, start: string): Lineage {
  const seen: Lineage = new Map([[start, { depth: 0, via: null }]]);
  let frontier = [start];
  while (frontier.length > 0) {
    const next: string[] = [];
    for (const id of frontier) {
      const depth = seen.get(id)!.depth + 1;
      for (const parent of graph.parentsOf(id)) {
        if (seen.has(parent)) continue;
        seen.set(parent, { depth, via: id });
        next.push(parent);
      }
    }
    frontier = next;
  }
  return seen;
}

/** The chain from `start` up to `ancestor`, both included. */
function climb(line: Lineage, ancestor: string) {
  const chain: string[] = [];
  for (let id: string | null = ancestor; id !== null; id = line.get(id)!.via) chain.push(id);
  return chain.reverse();
}

type Blood = { up: number; down: number; half: boolean; steps: string[][] };

/** The closest shared ancestry: `up` generations from A to the shared ancestor, `down` from B. */
function blood(graph: FamilyGraph, a: string, b: string): Blood | null {
  const lineA = lineage(graph, a);
  const lineB = lineage(graph, b);

  let best: { up: number; down: number; ids: string[] } | null = null;
  for (const [id, { depth: up }] of lineA) {
    const hit = lineB.get(id);
    if (!hit) continue;
    const down = hit.depth;
    if (best && best.up === up && best.down === down) best.ids.push(id);
    else if (
      !best ||
      up + down < best.up + best.down ||
      (up + down === best.up + best.down && Math.min(up, down) < Math.min(best.up, best.down))
    ) {
      best = { up, down, ids: [id] };
    }
  }
  if (!best) return null;

  const { up, down } = best;
  const top = best.ids[0];
  const fromA = climb(lineA, top);
  const fromB = climb(lineB, top);

  // Show both grandparents (say) when the two lines meet at a couple.
  const apex = [top];
  if (up > 0 && down > 0) {
    const childA = fromA[fromA.length - 2];
    const childB = fromB[fromB.length - 2];
    const other = best.ids.find(
      (id) => id !== top && graph.parentsOf(childA).includes(id) && graph.parentsOf(childB).includes(id),
    );
    if (other) apex.push(other);
  }

  const half =
    up === 1 && down === 1 && best.ids.length === 1 && graph.parentsOf(a).length === 2 && graph.parentsOf(b).length === 2;

  const steps = [...fromA.slice(0, -1).map((id) => [id]), apex, ...fromB.slice(0, -1).reverse().map((id) => [id])];
  return { up, down, half, steps };
}

function greats(count: number) {
  if (count <= 0) return "";
  return count <= 2 ? "great-".repeat(count) : `${count}× great-`;
}

function ordinal(n: number) {
  const words = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
  if (words[n]) return words[n];
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

function removed(n: number) {
  if (n === 0) return "";
  if (n === 1) return " once removed";
  if (n === 2) return " twice removed";
  return ` ${n} times removed`;
}

/** Names "A is B's …" from the generations each sits below their shared ancestor. */
export function bloodTerm(up: number, down: number, half = false) {
  if (up === 0) return down === 1 ? "parent" : `${greats(down - 2)}grandparent`;
  if (down === 0) return up === 1 ? "child" : `${greats(up - 2)}grandchild`;
  if (up === 1 && down === 1) return half ? "half-sibling" : "sibling";
  if (up === 1) return `${greats(down - 2)}aunt/uncle`;
  if (down === 1) return `${greats(up - 2)}niece/nephew`;
  return `${ordinal(Math.min(up, down) - 1)} cousin${removed(Math.abs(up - down))}`;
}

/** A is a blood relative of B's partner. */
function partnersRelativeTerm(graph: FamilyGraph, a: string, r: Blood) {
  const x = bloodTerm(r.up, r.down, r.half);
  if (r.up === 0) return `${x}-in-law`;
  if (x === "sibling" || x === "half-sibling") return "sibling-in-law";
  // Only call them a step-child when both of their own parents are already on the tree;
  // otherwise this may simply be a parent link nobody has added yet.
  if (x === "child") return graph.parentsOf(a).length >= 2 ? "step-child" : "partner's child";
  return `partner's ${x}`;
}

/** A is the partner of B's blood relative. */
function relativesPartnerTerm(graph: FamilyGraph, b: string, r: Blood) {
  const x = bloodTerm(r.up, r.down, r.half);
  if (x === "parent") return graph.parentsOf(b).length >= 2 ? "step-parent" : "parent's partner";
  if (r.up === 0) return `step-${x}`;
  if (x === "child") return "child-in-law";
  if (x === "sibling" || x === "half-sibling") return "sibling-in-law";
  if (r.up === 1) return `${x} by marriage`;
  return `${x}'s partner`;
}

/** Shortest chain through any mix of parent, child and partner links. */
function anyPath(graph: FamilyGraph, a: string, b: string) {
  const prev = new Map<string, string | null>([[a, null]]);
  let frontier = [a];
  while (frontier.length > 0 && !prev.has(b)) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const other of [...graph.parentsOf(id), ...graph.childrenOf(id), ...graph.partnersOf(id)]) {
        if (prev.has(other)) continue;
        prev.set(other, id);
        next.push(other);
      }
    }
    frontier = next;
  }
  if (!prev.has(b)) return null;
  const path: string[] = [];
  for (let id: string | null = b; id !== null; id = prev.get(id) ?? null) path.push(id);
  return path.reverse();
}

type Option = { distance: number; term: string; steps: string[][] };

function closest(options: Option[]): Kinship {
  const { term, steps } = options.reduce((best, o) => (o.distance < best.distance ? o : best));
  return { term, steps, blood: false };
}

/** How A is related to B, or null when nothing on the tree links them. */
export function findKinship(graph: FamilyGraph, a: string, b: string): Kinship | null {
  if (a === b || !graph.byId.has(a) || !graph.byId.has(b)) return null;

  const direct = blood(graph, a, b);
  if (direct) return { term: bloodTerm(direct.up, direct.down, direct.half), steps: direct.steps, blood: true };

  if (graph.partnersOf(b).includes(a)) return { term: "partner", steps: [[a], [b]], blood: false };

  // One marriage away: the closest of "relative of B's partner" and "partner of B's relative".
  const oneAway: Option[] = [];
  for (const p of graph.partnersOf(b)) {
    const r = blood(graph, a, p);
    if (r) oneAway.push({ distance: r.up + r.down, term: partnersRelativeTerm(graph, a, r), steps: [...r.steps, [b]] });
  }
  for (const q of graph.partnersOf(a)) {
    const r = blood(graph, q, b);
    if (r) oneAway.push({ distance: r.up + r.down, term: relativesPartnerTerm(graph, b, r), steps: [[a], ...r.steps] });
  }
  if (oneAway.length > 0) return closest(oneAway);

  // A parent's partner's child. As above, only "step-" when both sets of parents are known.
  for (const parent of graph.parentsOf(a)) {
    for (const partner of graph.partnersOf(parent)) {
      if (!graph.parentsOf(b).includes(partner)) continue;
      const sure = graph.parentsOf(a).length >= 2 && graph.parentsOf(b).length >= 2;
      return {
        term: sure ? "step-sibling" : "parent's partner's child",
        steps: [[a], [parent], [partner], [b]],
        blood: false,
      };
    }
  }

  // Two marriages away, e.g. a partner's sibling's partner.
  const twoAway: Option[] = [];
  for (const q of graph.partnersOf(a)) {
    for (const p of graph.partnersOf(b)) {
      const r = blood(graph, q, p);
      if (!r) continue;
      const x = bloodTerm(r.up, r.down, r.half);
      twoAway.push({
        distance: r.up + r.down,
        term: x.endsWith("sibling") ? "sibling-in-law" : `partner's ${x}'s partner`,
        steps: [[a], ...r.steps, [b]],
      });
    }
  }
  if (twoAway.length > 0) return closest(twoAway);

  const path = anyPath(graph, a, b);
  return path && { term: null, steps: path.map((id) => [id]), blood: false };
}

/** What `to` is to `from` across a single link, for describing a chain step by step. */
export function linkBetween(graph: FamilyGraph, from: string, to: string) {
  if (graph.parentsOf(from).includes(to)) return "parent";
  if (graph.childrenOf(from).includes(to)) return "child";
  if (graph.partnersOf(from).includes(to)) return "partner";
  return null;
}
