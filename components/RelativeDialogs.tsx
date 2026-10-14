"use client";

import { useState } from "react";
import { friendlyError, linkPeople } from "@/lib/family";
import type { Person, PersonInput, RelationChoice } from "@/lib/types";
import { useFamily } from "./FamilyProvider";
import { Modal } from "./Modal";
import { PersonForm } from "./PersonForm";
import { PersonPicker } from "./PersonPicker";

const RELATION_WORD: Record<RelationChoice, string> = {
  parent: "parent",
  child: "child",
  partner: "partner",
  sibling: "sibling",
};

function firstName(p: Person) {
  return p.nickname || p.full_name.split(" ")[0];
}

export function AddRelativeDialog({
  target,
  relation,
  onClose,
}: {
  target: Person;
  relation: RelationChoice;
  onClose: () => void;
}) {
  const { supabase, graph, people, refresh, userId, me } = useFamily();
  const partners = graph.partnersOf(target.id).map((id) => graph.byId.get(id)!).filter(Boolean);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [otherParent, setOtherParent] = useState<string>(partners.length === 1 ? partners[0].id : "");
  const [picked, setPicked] = useState<Person | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isTargetMe = target.id === me?.id;
  const whose = isTargetMe ? "your" : `${firstName(target)}'s`;
  const title = `Add ${whose} ${RELATION_WORD[relation]}`;
  const siblingBlocked = relation === "sibling" && graph.parentsOf(target.id).length === 0;

  async function addNew(values: PersonInput) {
    const { data, error } = await supabase
      .from("people")
      .insert({ ...values, created_by: userId })
      .select("id")
      .single();
    if (error) throw new Error(friendlyError(error.message));
    try {
      await linkPeople(supabase, graph, data.id, relation, target.id, otherParent || null);
    } catch (e) {
      await supabase.from("people").delete().eq("id", data.id);
      throw e;
    }
    await refresh();
    onClose();
  }

  async function connectExisting() {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      await linkPeople(supabase, graph, picked.id, relation, target.id, otherParent || null);
      await refresh();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const otherParentField =
    relation === "child" && partners.length > 0 ? (
      <div>
        <label className="label" htmlFor="other-parent">
          Other parent
        </label>
        <select id="other-parent" className="field" value={otherParent} onChange={(e) => setOtherParent(e.target.value)}>
          {partners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
            </option>
          ))}
          <option value="">Someone else, or not in the tree</option>
        </select>
      </div>
    ) : null;

  if (siblingBlocked) {
    return (
      <Modal title={title} onClose={onClose}>
        <p className="text-ink-2">
          Siblings are linked through their parents. Add a parent for {isTargetMe ? "yourself" : firstName(target)} first, then add the
          sibling as that parent&apos;s child.
        </p>
        <div className="mt-4 flex justify-end">
          <button className="btn-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="mb-5 grid grid-cols-2 rounded-full border border-line bg-surface-2 p-1 text-sm">
        {(["new", "existing"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-full px-3 py-1.5 font-medium ${mode === m ? "bg-surface text-ink shadow-card" : "text-ink-3"}`}
          >
            {m === "new" ? "Someone new" : "Already in the tree"}
          </button>
        ))}
      </div>

      {mode === "new" ? (
        <PersonForm isSelf={false} submitLabel="Add to the tree" onSubmit={addNew} onCancel={onClose}>
          {otherParentField}
        </PersonForm>
      ) : (
        <div className="space-y-4">
          <PersonPicker
            people={people.filter((p) => p.id !== target.id)}
            selectedId={picked?.id ?? null}
            onSelect={setPicked}
            autoFocus
          />
          {otherParentField}
          {error && <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button className="btn-primary" disabled={!picked || busy} onClick={connectExisting}>
              {busy ? "Connecting…" : picked ? `Connect ${firstName(picked)}` : "Connect"}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// What the other person is to me, and the matching "I am their ..." the linking code expects.
const THEY_ARE_MY: { label: string; iAmTheir: RelationChoice }[] = [
  { label: "parent", iAmTheir: "child" },
  { label: "partner", iAmTheir: "partner" },
  { label: "sibling", iAmTheir: "sibling" },
  { label: "child", iAmTheir: "parent" },
];

/** Connects the viewer's own card to someone already in the tree: "Asha is my parent". */
export function ConnectMeDialog({ me, target, onClose }: { me: Person; target: Person; onClose: () => void }) {
  const { supabase, graph, refresh } = useFamily();
  const partners = graph.partnersOf(target.id).map((id) => graph.byId.get(id)!).filter((p) => p && p.id !== me.id);
  const [choice, setChoice] = useState<RelationChoice | null>(null);
  const [otherParent, setOtherParent] = useState<string>(partners.length === 1 ? partners[0].id : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = firstName(target);
  const noParents = graph.parentsOf(target.id).length === 0 && graph.parentsOf(me.id).length === 0;

  async function connect() {
    if (!choice) return;
    setBusy(true);
    setError(null);
    try {
      await linkPeople(supabase, graph, me.id, choice, target.id, choice === "child" ? otherParent || null : null);
      await refresh();
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title={`How are you related to ${name}?`} onClose={onClose}>
      <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={`${name} is my`}>
        {THEY_ARE_MY.map(({ label, iAmTheir }) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={choice === iAmTheir}
            onClick={() => {
              setChoice(iAmTheir);
              setError(null);
            }}
            className={`rounded-xl border px-4 py-3 text-left transition-colors ${
              choice === iAmTheir ? "border-accent bg-accent-soft font-semibold text-accent" : "border-line bg-surface hover:bg-surface-2"
            }`}
          >
            {name} is my {label}
          </button>
        ))}
      </div>

      {choice === "child" && partners.length > 0 && (
        <div className="mt-4">
          <label className="label" htmlFor="connect-other-parent">
            My other parent
          </label>
          <select id="connect-other-parent" className="field" value={otherParent} onChange={(e) => setOtherParent(e.target.value)}>
            {partners.map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
            <option value="">Someone else, or not in the tree</option>
          </select>
        </div>
      )}

      {choice === "sibling" && noParents ? (
        <p className="mt-4 rounded-xl bg-surface-2 px-3 py-2 text-sm text-ink-2">
          Brothers and sisters are linked through their parents, and neither of you has a parent in the tree yet. Add a parent to your card
          first (they don&apos;t need to be on the app), then come back and connect.
        </p>
      ) : (
        <p className="mt-4 text-sm text-ink-3">
          Something else, like a cousin, aunt, or grandparent? Connect to your own parent, partner, sibling, or child instead. The tree works
          out everyone else from there.
        </p>
      )}

      {error && <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn-primary" disabled={!choice || busy || (choice === "sibling" && noParents)} onClick={connect}>
          {busy ? "Connecting…" : "Connect us"}
        </button>
      </div>
    </Modal>
  );
}

export function EditPersonDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const { supabase, refresh, userId } = useFamily();
  const isSelf = person.owner_id === userId;

  async function save(values: PersonInput) {
    const { error } = await supabase.from("people").update(values).eq("id", person.id);
    if (error) throw new Error(friendlyError(error.message));
    await refresh();
    onClose();
  }

  return (
    <Modal title={isSelf ? "Edit your card" : `Edit ${firstName(person)}'s card`} onClose={onClose}>
      {!isSelf && (
        <p className="mb-4 rounded-xl bg-surface-2 px-3 py-2 text-sm text-ink-2">
          {firstName(person)} hasn&apos;t claimed this card yet, so any family member can update it.
        </p>
      )}
      <PersonForm initial={person} isSelf={isSelf} submitLabel="Save" onSubmit={save} onCancel={onClose} />
    </Modal>
  );
}
