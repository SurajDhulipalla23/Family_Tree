"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { PlusIcon } from "@/components/Icons";
import { useFamily } from "@/components/FamilyProvider";
import { PersonForm } from "@/components/PersonForm";
import { PersonPicker } from "@/components/PersonPicker";
import { AddRelativeDialog } from "@/components/RelativeDialogs";
import { friendlyError, linkPeople } from "@/lib/family";
import type { Person, PersonInput, RelationChoice } from "@/lib/types";

export function MyCard() {
  const { me, people, email } = useFamily();
  const unclaimed = people.filter((p) => p.owner_id === null);

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      {me ? (
        <>
          <ConnectPanel me={me} />
          <AddFamilyPanel me={me} />
          <EditMine me={me} />
        </>
      ) : (
        <>
          <h1 className="font-display text-4xl">Add yourself to the tree</h1>
          <p className="mt-2 text-ink-2">A quick card so family knows who you are, what you&apos;re up to, and where you live.</p>
          {unclaimed.length > 0 && <ClaimPanel candidates={unclaimed} />}
          <CreateMine />
        </>
      )}

      <div className="mt-12 flex items-center justify-between border-t border-line pt-5 text-sm text-ink-3">
        <span>Signed in as {email}</span>
        <form action="/auth/signout" method="post">
          <button className="hover:text-ink">Sign out</button>
        </form>
      </div>
    </div>
  );
}

function ClaimPanel({ candidates }: { candidates: Person[] }) {
  const { supabase, userId, refresh } = useFamily();
  const [picked, setPicked] = useState<Person | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function claim() {
    if (!picked) return;
    const { error } = await supabase
      .from("people")
      .update({ owner_id: userId })
      .eq("id", picked.id)
      .is("owner_id", null);
    if (error) setError(friendlyError(error.message));
    else await refresh();
  }

  return (
    <section className="mt-8 rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-display text-xl">Did a relative already add you?</h2>
      <p className="mt-1 text-sm text-ink-2">If so, claim that card instead of making a new one. Your connections stay in place.</p>
      {!open ? (
        <button className="btn-ghost mt-4" onClick={() => setOpen(true)}>
          Look for my card
        </button>
      ) : (
        <div className="mt-4 space-y-3">
          <PersonPicker people={candidates} selectedId={picked?.id ?? null} onSelect={setPicked} placeholder="Search for your name" />
          {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
          <button className="btn-primary" disabled={!picked} onClick={claim}>
            {picked ? `Yes, I'm ${picked.full_name}` : "Pick your card"}
          </button>
        </div>
      )}
    </section>
  );
}

function CreateMine() {
  const { supabase, userId, refresh } = useFamily();

  async function create(values: PersonInput) {
    const { error } = await supabase.from("people").insert({ ...values, owner_id: userId, created_by: userId });
    if (error) throw new Error(friendlyError(error.message));
    await refresh();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="mb-5 font-display text-xl">Your card</h2>
      <PersonForm isSelf submitLabel="Create my card" onSubmit={create} />
    </section>
  );
}

function EditMine({ me }: { me: Person }) {
  const { supabase, refresh, select } = useFamily();
  const [saved, setSaved] = useState(false);

  async function save(values: PersonInput) {
    const { error } = await supabase.from("people").update(values).eq("id", me.id);
    if (error) throw new Error(friendlyError(error.message));
    await refresh();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <section className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-display text-xl">Your card</h2>
        <button className="text-sm text-ink-3 hover:text-ink" onClick={() => select(me.id)}>
          Preview
        </button>
      </div>
      <PersonForm key={me.updated_at} initial={me} isSelf submitLabel={saved ? "Saved ✓" : "Save changes"} onSubmit={save} />
    </section>
  );
}

function AddFamilyPanel({ me }: { me: Person }) {
  const [relation, setRelation] = useState<RelationChoice | null>(null);
  return (
    <section className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="font-display text-xl">Add family who aren&apos;t on the app</h2>
      <p className="mt-1 text-sm text-ink-2">
        Grandparents who&apos;d rather not deal with technology, relatives who have passed away, little kids: make a card for them. Anyone in
        the family can fill it in, and if they ever sign up they can claim it as their own.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {(
          [
            ["parent", "My parent"],
            ["partner", "My partner"],
            ["sibling", "My sibling"],
            ["child", "My child"],
          ] as const
        ).map(([rel, label]) => (
          <button key={rel} className="btn-ghost" onClick={() => setRelation(rel)}>
            <PlusIcon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs text-ink-3">
        For grandparents and further back, open a parent&apos;s card (in the tree or here once added) and use <em>Add a relative → Parent</em>.
      </p>
      {relation && <AddRelativeDialog target={me} relation={relation} onClose={() => setRelation(null)} />}
    </section>
  );
}

const RELATIONS: { value: RelationChoice; label: string }[] = [
  { value: "child", label: "child" },
  { value: "parent", label: "parent" },
  { value: "partner", label: "partner" },
  { value: "sibling", label: "sibling" },
];

function ConnectPanel({ me }: { me: Person }) {
  const { supabase, graph, people, refresh, select } = useFamily();
  const [relation, setRelation] = useState<RelationChoice>("child");
  const [target, setTarget] = useState<Person | null>(null);
  const [otherParent, setOtherParent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const others = people.filter((p) => p.id !== me.id);
  const connections =
    graph.parentsOf(me.id).length + graph.childrenOf(me.id).length + graph.partnersOf(me.id).length;
  const targetPartners = target ? graph.partnersOf(target.id).map((id) => graph.byId.get(id)!) : [];

  function pickTarget(p: Person) {
    setTarget(p);
    const partners = graph.partnersOf(p.id);
    setOtherParent(partners.length === 1 ? partners[0] : "");
    setDone(null);
  }

  async function connect() {
    if (!target) return;
    setBusy(true);
    setError(null);
    try {
      // "I am <target>'s <relation>". When I'm their child, their partner is my other parent.
      await linkPeople(supabase, graph, me.id, relation, target.id, relation === "child" ? otherParent || null : null);
      await refresh();
      setDone(`Connected to ${target.full_name}.`);
      setTarget(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (others.length === 0) {
    return (
      <section className="rounded-2xl border border-line bg-accent-soft p-5">
        <h1 className="font-display text-2xl">You&apos;re the first one here</h1>
        <p className="mt-1 text-ink-2">
          Start the tree by adding your parents, partner, or kids from your card, then invite relatives with the{" "}
          <strong>Invite</strong> button.
        </p>
        <button className="btn-primary mt-4" onClick={() => select(me.id)}>
          Open my card
        </button>
      </section>
    );
  }

  return (
    <section className={`rounded-2xl border p-5 sm:p-6 ${connections === 0 ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}>
      <div className="flex items-center gap-3">
        <Avatar person={me} size={44} />
        <div>
          <h1 className="font-display text-2xl">{connections === 0 ? "Last step: find your place" : "Add a connection"}</h1>
          <p className="text-sm text-ink-2">
            {connections === 0
              ? "Connect yourself to someone already in the tree."
              : `You're connected to ${connections} ${connections === 1 ? "person" : "people"} directly.`}{" "}
            <Link href={`/tree?focus=${me.id}`} className="underline underline-offset-2">
              See yourself in the tree
            </Link>
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-ink-2">
        <span>I am the</span>
        <select className="field w-auto py-1.5" value={relation} onChange={(e) => setRelation(e.target.value as RelationChoice)}>
          {RELATIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <span>of{target ? ` ${target.full_name}` : "…"}</span>
      </div>

      <div className="mt-3">
        <PersonPicker people={others} selectedId={target?.id ?? null} onSelect={pickTarget} />
      </div>

      {relation === "child" && targetPartners.length > 0 && (
        <div className="mt-3">
          <label className="label" htmlFor="me-other-parent">
            Other parent
          </label>
          <select id="me-other-parent" className="field" value={otherParent} onChange={(e) => setOtherParent(e.target.value)}>
            {targetPartners.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
            <option value="">Someone else, or not in the tree</option>
          </select>
        </div>
      )}

      {error && <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      {done && <p className="mt-3 text-sm font-medium text-accent">{done}</p>}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={!target || busy} onClick={connect}>
          {busy ? "Connecting…" : "Connect"}
        </button>
        <span className="text-xs text-ink-3">
          Can&apos;t find them? Add them from your card with <em>Add a relative</em>.
        </span>
      </div>
    </section>
  );
}
