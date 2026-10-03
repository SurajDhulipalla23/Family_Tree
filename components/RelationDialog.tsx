"use client";

import { useCallback, useMemo, useState } from "react";
import { findKinship, linkBetween } from "@/lib/kinship";
import type { Person } from "@/lib/types";
import { Avatar } from "./Avatar";
import { useFamily } from "./FamilyProvider";
import { SwapIcon } from "./Icons";
import { Modal } from "./Modal";
import { PersonPicker } from "./PersonPicker";

type Slot = "a" | "b";

const capitalize = (s: string) => s[0].toUpperCase() + s.slice(1);
const firstName = (p: Person) => p.full_name.trim().split(/\s+/)[0];
const shown = (p: Person, short: boolean) => (short ? firstName(p) : p.full_name);
/** "grandparents", "parents-in-law": for when a couple share one step of the chain. */
const plural = (term: string) => term.replace(/(-in-law)?$/, "s$1");

/** Pick two people and see what they are to each other, and through whom. */
export function RelationDialog({
  initialA = null,
  initialB = null,
  onClose,
}: {
  initialA?: string | null;
  initialB?: string | null;
  onClose: () => void;
}) {
  const { people, graph, me, select } = useFamily();
  const [aId, setA] = useState(initialA);
  const [bId, setB] = useState(initialB);
  const [picking, setPicking] = useState<Slot | null>(initialA ? (initialB ? null : "b") : "a");

  const a = aId ? graph.byId.get(aId) : undefined;
  const b = bId ? graph.byId.get(bId) : undefined;
  const kin = useMemo(() => (a && b ? findKinship(graph, a.id, b.id) : null), [graph, a, b]);
  const reverse = useMemo(() => (a && b ? findKinship(graph, b.id, a.id) : null), [graph, a, b]);

  const meId = me?.id;
  const whose = useCallback((p: Person, short = false) => (p.id === meId ? "your" : `${shown(p, short)}'s`), [meId]);
  const subject = (p: Person, short = false) => (p.id === meId ? "You are" : `${shown(p, short)} is`);
  const plain = (p: Person, you: string) => (p.id === meId ? you : p.full_name);

  // The chain is read starting from B, so each person along it can be labelled as "B's …".
  const chain = useMemo(() => {
    if (!kin || !b) return [];
    const steps = [...kin.steps].reverse();
    return steps.map((ids, i) => {
      const members = ids.map((id) => graph.byId.get(id)!);
      if (i === 0) return { members, caption: null };
      const term = findKinship(graph, ids[0], b.id)?.term;
      if (term) return { members, caption: capitalize(`${whose(b, true)} ${ids.length > 1 ? plural(term) : term}`) };
      const previous = graph.byId.get(steps[i - 1][0])!;
      const link = linkBetween(graph, previous.id, ids[0]);
      return { members, caption: link && capitalize(`${whose(previous, true)} ${link}`) };
    });
  }, [kin, b, graph, whose]);

  function choose(p: Person) {
    if (picking === "a") {
      setA(p.id);
      setPicking(b ? null : "b");
    } else {
      setB(p.id);
      setPicking(a ? null : "a");
    }
  }

  const slot = (which: Slot, person: Person | undefined) => (
    <button
      type="button"
      onClick={() => setPicking(picking === which ? null : which)}
      aria-pressed={picking === which}
      className={`flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-center transition-colors ${
        picking === which ? "border-accent bg-accent-soft" : person ? "border-line hover:bg-surface-2" : "border-dashed border-line hover:bg-surface-2"
      }`}
    >
      {person ? (
        <Avatar person={person} size={48} />
      ) : (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 text-xl text-ink-3">?</span>
      )}
      <span className="w-full truncate text-sm font-medium">
        {person ? plain(person, "You") : "Choose someone"}
      </span>
      {person && <span className="text-xs text-ink-3">Change</span>}
    </button>
  );

  return (
    <Modal title="How are they related?" onClose={onClose}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
        {slot("a", a)}
        <button
          type="button"
          className="self-center rounded-full p-2 text-ink-3 hover:bg-surface-2 hover:text-ink disabled:opacity-40"
          disabled={!a || !b}
          onClick={() => {
            setA(bId);
            setB(aId);
          }}
          aria-label="Swap the two people"
        >
          <SwapIcon />
        </button>
        {slot("b", b)}
      </div>

      {picking && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-ink-2">{picking === "a" ? "Who do you want to look up?" : "Related to whom?"}</p>
          <PersonPicker
            people={people.filter((p) => p.id !== (picking === "a" ? bId : aId))}
            selectedId={picking === "a" ? aId : bId}
            onSelect={choose}
          />
        </div>
      )}

      {!picking && a && b && !kin && (
        <p className="mt-5 rounded-xl bg-surface-2 p-4 text-sm text-ink-2">
          Nothing on the tree links {plain(a, "you")} and {plain(b, "you")} yet.
          Once the cards in between are added and connected, the relationship will show up here.
        </p>
      )}

      {!picking && a && b && kin && (
        <div className="mt-5">
          <p className="font-serif text-2xl leading-snug">
            {kin.term ? (
              <>
                {subject(a)} <span className="text-accent">{whose(b)} {kin.term}</span>
              </>
            ) : (
              <>
                {plain(a, "You")} and {plain(b, "you")} are{" "}
                <span className="text-accent">connected by marriage</span>
              </>
            )}
          </p>
          {kin.term && reverse?.term && reverse.term !== kin.term && (
            <p className="mt-1 text-ink-2">
              {subject(b, true)} {whose(a, true)} {reverse.term}
            </p>
          )}

          <h3 className="mt-6 mb-3 text-xs font-semibold tracking-wide text-ink-3 uppercase">How they connect</h3>
          <ol className="ml-2 space-y-4 border-l border-line pl-5">
            {chain.map(({ members, caption }, i) => {
              const end = i === 0 || i === chain.length - 1;
              return (
                <li key={members[0].id} className="relative">
                  <span
                    className={`absolute top-2.5 -left-[25.5px] h-2.5 w-2.5 rounded-full ${end ? "bg-accent" : "bg-[var(--edge)]"}`}
                    aria-hidden
                  />
                  {caption && <p className="mb-1 text-xs text-ink-3">{caption}</p>}
                  <div className="flex flex-wrap gap-2">
                    {members.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          onClose();
                          select(p.id);
                        }}
                        className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pr-3 pl-1 hover:bg-surface-2"
                      >
                        <Avatar person={p} size={26} />
                        <span className="text-sm">{plain(p, "You")}</span>
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </Modal>
  );
}
