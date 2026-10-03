import assert from "node:assert/strict";
import { test } from "node:test";
import { buildGraph } from "./family.ts";
import { findKinship } from "./kinship.ts";
import type { Person, Relationship } from "./types.ts";

const names = [
  "ggp", "venkat", "lakshmi", "gopal", "hari", "indu",
  "ravi", "padma", "anika", "rohan", "sam", "samParent",
  "sunita", "arjun", "maya", "zoe",
  "kiran", "emma", "leo", "greg", "finn",
  "exPartner", "nina",
  "p1", "p1x", "c1", "p2", "p2x", "c2",
  "loneParent", "loneChild", "lonePartner",
  "stranger",
];
const people = names.map((id) => ({ id, full_name: id }) as Person);

let n = 0;
const link = (kind: "parent" | "partner", a: string, b: string) =>
  ({ id: String(n++), kind, person_a: a, person_b: b, created_by: null, created_at: "" }) satisfies Relationship;
const kids = (parents: string[], children: string[]) =>
  parents.flatMap((p) => children.map((c) => link("parent", p, c)));

const graph = buildGraph(people, [
  ...kids(["ggp"], ["venkat", "gopal"]),
  ...kids(["gopal"], ["hari"]),
  ...kids(["hari"], ["indu"]),
  link("partner", "venkat", "lakshmi"),
  ...kids(["venkat", "lakshmi"], ["ravi", "sunita", "kiran"]),
  link("partner", "ravi", "padma"),
  ...kids(["ravi", "padma"], ["anika", "rohan"]),
  link("partner", "rohan", "sam"),
  ...kids(["samParent"], ["sam"]),
  link("partner", "sunita", "arjun"),
  ...kids(["sunita", "arjun"], ["maya"]),
  ...kids(["maya"], ["zoe"]),
  link("partner", "kiran", "emma"),
  ...kids(["kiran", "emma"], ["leo"]),
  ...kids(["emma", "greg"], ["finn"]),
  ...kids(["ravi", "exPartner"], ["nina"]),
  ...kids(["p1", "p1x"], ["c1"]),
  ...kids(["p2", "p2x"], ["c2"]),
  link("partner", "p1", "p2"),
  ...kids(["loneParent"], ["loneChild"]),
  link("partner", "loneParent", "lonePartner"),
]);

const term = (a: string, b: string) => findKinship(graph, a, b)?.term;

test("direct line", () => {
  assert.equal(term("ravi", "rohan"), "parent");
  assert.equal(term("rohan", "ravi"), "child");
  assert.equal(term("lakshmi", "rohan"), "grandparent");
  assert.equal(term("rohan", "lakshmi"), "grandchild");
  assert.equal(term("ggp", "rohan"), "great-grandparent");
  assert.equal(term("ggp", "zoe"), "great-great-grandparent");
  assert.equal(term("zoe", "ggp"), "great-great-grandchild");
});

test("siblings, aunts and uncles, nieces and nephews", () => {
  assert.equal(term("anika", "rohan"), "sibling");
  assert.equal(term("nina", "rohan"), "half-sibling");
  assert.equal(term("leo", "finn"), "half-sibling");
  assert.equal(term("sunita", "rohan"), "aunt/uncle");
  assert.equal(term("rohan", "sunita"), "niece/nephew");
  assert.equal(term("gopal", "rohan"), "great-aunt/uncle");
  assert.equal(term("rohan", "gopal"), "great-niece/nephew");
  assert.equal(term("zoe", "ravi"), "great-niece/nephew");
});

test("cousins", () => {
  assert.equal(term("maya", "rohan"), "first cousin");
  assert.equal(term("zoe", "rohan"), "first cousin once removed");
  assert.equal(term("rohan", "zoe"), "first cousin once removed");
  assert.equal(term("indu", "rohan"), "second cousin");
  assert.equal(term("hari", "rohan"), "first cousin once removed");
  assert.equal(term("indu", "zoe"), "second cousin once removed");
  assert.equal(term("hari", "zoe"), "first cousin twice removed");
});

test("by marriage", () => {
  assert.equal(term("sam", "rohan"), "partner");
  assert.equal(term("padma", "venkat"), "child-in-law");
  assert.equal(term("venkat", "padma"), "parent-in-law");
  assert.equal(term("ggp", "padma"), "grandparent-in-law");
  assert.equal(term("emma", "ravi"), "sibling-in-law");
  assert.equal(term("ravi", "emma"), "sibling-in-law");
  assert.equal(term("padma", "emma"), "sibling-in-law");
  assert.equal(term("emma", "rohan"), "aunt/uncle by marriage");
  assert.equal(term("rohan", "emma"), "partner's niece/nephew");
  assert.equal(term("sam", "sunita"), "niece/nephew's partner");
  assert.equal(term("sam", "maya"), "first cousin's partner");
  assert.equal(term("maya", "sam"), "partner's first cousin");
  assert.equal(term("lakshmi", "sam"), "grandparent-in-law");
  assert.equal(term("sam", "lakshmi"), "grandchild's partner");
});

test("step-relations are only claimed when both parents are on the tree", () => {
  assert.equal(term("kiran", "finn"), "step-parent");
  assert.equal(term("finn", "kiran"), "step-child");
  assert.equal(term("c1", "c2"), "step-sibling");
  assert.equal(term("lonePartner", "loneChild"), "parent's partner");
  assert.equal(term("loneChild", "lonePartner"), "partner's child");
});

test("no everyday word, and no link at all", () => {
  const far = findKinship(graph, "samParent", "ravi");
  assert.equal(far?.term, null);
  assert.deepEqual(far?.steps, [["samParent"], ["sam"], ["rohan"], ["ravi"]]);
  assert.equal(findKinship(graph, "stranger", "rohan"), null);
  assert.equal(findKinship(graph, "rohan", "rohan"), null);
});

test("the chain runs through the shared couple", () => {
  const kin = findKinship(graph, "maya", "rohan")!;
  assert.equal(kin.blood, true);
  assert.deepEqual(
    kin.steps.map((s) => [...s].sort()),
    [["maya"], ["sunita"], ["lakshmi", "venkat"], ["ravi"], ["rohan"]],
  );
  assert.deepEqual(findKinship(graph, "lakshmi", "rohan")!.steps, [["lakshmi"], ["ravi"], ["rohan"]]);
  assert.deepEqual(findKinship(graph, "emma", "rohan")!.steps.map((s) => [...s].sort()), [
    ["emma"], ["kiran"], ["lakshmi", "venkat"], ["ravi"], ["rohan"],
  ]);
});

test("survives a loop in the data", () => {
  const loop = buildGraph(
    ["a", "b", "c"].map((id) => ({ id, full_name: id }) as Person),
    [link("parent", "a", "b"), link("parent", "b", "c"), link("parent", "c", "a")],
  );
  assert.ok(findKinship(loop, "a", "c"));
});
