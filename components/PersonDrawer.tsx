"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { countdown, upcomingBirthdays } from "@/lib/birthdays";
import { canEdit, friendlyError, lifespan } from "@/lib/family";
import { findKinship } from "@/lib/kinship";
import type { Person, RelationChoice, Relationship } from "@/lib/types";
import { useToday } from "@/lib/useToday";
import { Avatar } from "./Avatar";
import { useFamily } from "./FamilyProvider";
import { CakeIcon, CloseIcon, GlobeIcon, LinkIcon, PinIcon, PlusIcon, RelationIcon, TreeIcon } from "./Icons";
import { PersonalLinkDialog } from "./PersonalLink";
import { RelationDialog } from "./RelationDialog";
import { AddRelativeDialog, ConnectMeDialog, EditPersonDialog } from "./RelativeDialogs";

type Dialog = { kind: "edit" } | { kind: "add"; relation: RelationChoice } | { kind: "relation" } | { kind: "link" } | { kind: "connect" } | null;

export function PersonDrawer() {
  const { selectedId, select, graph } = useFamily();
  const person = selectedId ? graph.byId.get(selectedId) : undefined;

  useEffect(() => {
    if (!person) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [person, select]);

  if (!person) return null;
  // Keyed so dialogs and confirmations reset when switching people.
  return <DrawerBody key={person.id} person={person} />;
}

function DrawerBody({ person }: { person: Person }) {
  const { supabase, userId, me, graph, relationships, refresh, select, isAdmin, family } = useFamily();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [editingLinks, setEditingLinks] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isMe = person.owner_id === userId;
  const editable = canEdit(person, userId);
  const claimed = person.owner_id !== null;
  const span = lifespan(person, true);
  const parents = graph.parentsOf(person.id);
  const partners = graph.partnersOf(person.id);
  const siblings = graph.siblingsOf(person.id);
  const children = graph.childrenOf(person.id);
  const canDelete = isAdmin || isMe || (!claimed && person.created_by === userId);
  // Mirrors the database rules in card_link_token: your own card; a card nobody has
  // opened yet (admins only while joining is paused); admins for a card already in use.
  const canGetLink = !person.deceased && (isMe || isAdmin || (!claimed && family.joining_open));

  // What this person is to the viewer, e.g. "Your first cousin".
  const toMe = useMemo(() => (me && !isMe ? findKinship(graph, person.id, me.id)?.term : null), [graph, person.id, me, isMe]);
  const today = useToday();
  const birthday = today ? upcomingBirthdays([person], today)[0] : undefined;

  function findLink(other: string, as: "parent" | "partner" | "child"): Relationship | undefined {
    return relationships.find((r) =>
      as === "partner"
        ? r.kind === "partner" &&
          ((r.person_a === person.id && r.person_b === other) || (r.person_b === person.id && r.person_a === other))
        : as === "parent"
          ? r.kind === "parent" && r.person_a === other && r.person_b === person.id
          : r.kind === "parent" && r.person_a === person.id && r.person_b === other,
    );
  }

  function canUnlink(r: Relationship) {
    if (isAdmin || r.created_by === userId) return true;
    return [r.person_a, r.person_b].some((id) => graph.byId.get(id)?.owner_id === userId);
  }

  async function run(action: () => PromiseLike<{ error: { message: string } | null }>) {
    setError(null);
    const { error } = await action();
    if (error) setError(friendlyError(error.message));
    else await refresh();
  }

  async function claim() {
    if (!confirm(`Claim this card as yours? Only you will be able to edit it afterwards.`)) return;
    await run(() => supabase.from("people").update({ owner_id: userId }).eq("id", person.id).is("owner_id", null));
  }

  async function remove() {
    const msg = isMe
      ? "Delete your card? You'll disappear from the tree and the map, along with your connections."
      : `Delete ${person.full_name}'s card and their connections?`;
    if (!confirm(msg)) return;
    setError(null);
    const { error } = await supabase.from("people").delete().eq("id", person.id);
    if (error) setError(friendlyError(error.message));
    else {
      select(null);
      await refresh();
    }
  }

  const section = (label: string, ids: string[], as: "parent" | "partner" | "child" | "sibling") =>
    ids.length > 0 && (
      <div>
        <h3 className="mb-2 eyebrow">{label}</h3>
        <ul className="flex flex-wrap gap-2">
          {ids.map((id) => {
            const p = graph.byId.get(id)!;
            const link = as === "sibling" ? undefined : findLink(id, as);
            return (
              <li key={id} className="flex items-center rounded-full border border-line bg-surface">
                <button onClick={() => select(id)} className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 hover:bg-surface-2">
                  <Avatar person={p} size={26} />
                  <span className="text-sm">{p.full_name}</span>
                </button>
                {editingLinks && link && canUnlink(link) && (
                  <button
                    onClick={() => run(() => supabase.from("relationships").delete().eq("id", link.id))}
                    className="mr-1 rounded-full p-1 text-ink-3 hover:bg-danger-soft hover:text-danger"
                    aria-label={`Remove link to ${p.full_name}`}
                  >
                    <CloseIcon className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    );

  const hasRelatives = parents.length + partners.length + siblings.length + children.length > 0;

  return (
    <>
      <aside
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col rounded-t-3xl border border-line bg-surface shadow-pop md:inset-y-0 md:top-16 md:right-0 md:left-auto md:max-h-none md:w-[420px] md:rounded-none md:border-y-0 md:border-r-0"
        aria-label={`${person.full_name}'s card`}
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <span className="text-xs font-medium text-ink-3">
            {isMe ? "Your card" : claimed ? "Their own card" : "Added by family · not opened by them yet"}
          </span>
          <button onClick={() => select(null)} className="rounded-full p-1.5 text-ink-3 hover:bg-surface-2 hover:text-ink" aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pt-2 pb-8">
          <div className="flex items-start gap-4">
            <Avatar person={person} size={88} className={person.deceased ? "grayscale-[40%]" : ""} />
            <div className="min-w-0 pt-1">
              <h2 className="font-display text-2xl leading-tight">{person.full_name}</h2>
              {person.nickname && <p className="text-ink-2">“{person.nickname}”</p>}
              {span && <p className="mt-0.5 text-sm text-ink-3">{span}</p>}
              {birthday && birthday.inDays <= 30 && (
                <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-warm">
                  <CakeIcon className="h-4 w-4 shrink-0" />
                  Birthday {countdown(birthday.inDays).toLowerCase()}
                  {birthday.turns !== null && ` · turns ${birthday.turns}`}
                </p>
              )}
              {toMe && (
                <button
                  onClick={() => setDialog({ kind: "relation" })}
                  className="mt-2 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent hover:brightness-95"
                  title="See how you're related"
                >
                  Your {toMe}
                </button>
              )}
            </div>
          </div>

          {(person.headline || person.location_name) && (
            <div className="mt-4 space-y-1.5">
              {person.headline && <p className="font-medium">{person.headline}</p>}
              {person.location_name && (
                <p className="flex items-start gap-1.5 text-sm text-ink-2">
                  <PinIcon className="mt-0.5 h-4 w-4 shrink-0" />
                  {person.location_name}
                </p>
              )}
            </div>
          )}

          {person.bio ? (
            <p className="mt-4 leading-relaxed whitespace-pre-line text-ink-2">{person.bio}</p>
          ) : (
            <p className="mt-4 text-sm text-ink-3 italic">
              {isMe ? "Add a few words so family knows what you're up to." : "No description yet."}
            </p>
          )}

          {me && !isMe && !toMe && (
            <div className="mt-5 rounded-xl border border-accent bg-accent-soft p-4">
              <p className="text-sm text-ink-2">
                You and {person.nickname || person.full_name.split(" ")[0]} aren&apos;t connected in the tree yet. If they&apos;re your parent,
                partner, sibling, or child, link your cards.
              </p>
              <button className="btn-primary mt-3" onClick={() => setDialog({ kind: "connect" })}>
                <RelationIcon className="h-4 w-4" /> Connect us
              </button>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            {editable && (
              <button className="btn-primary" onClick={() => setDialog({ kind: "edit" })}>
                {isMe ? "Edit my card" : "Edit card"}
              </button>
            )}
            {!claimed && !me && (
              <button className="btn-ghost" onClick={claim}>
                This is me
              </button>
            )}
            <Link href={`/tree?focus=${person.id}`} className="btn-ghost">
              <TreeIcon className="h-4 w-4" /> In tree
            </Link>
            {person.lat !== null && (
              <Link href={`/map?focus=${person.id}`} className="btn-ghost">
                <GlobeIcon className="h-4 w-4" /> On map
              </Link>
            )}
            <button className="btn-ghost" onClick={() => setDialog({ kind: "relation" })}>
              <RelationIcon className="h-4 w-4" /> {me && !isMe ? "How we're related" : "Related to…"}
            </button>
            {canGetLink && (
              <button className="btn-ghost" onClick={() => setDialog({ kind: "link" })}>
                <LinkIcon className="h-4 w-4" /> {isMe ? "My personal link" : "Send them a link"}
              </button>
            )}
          </div>

          <div className="mt-7 space-y-4 border-t border-line pt-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg">Family</h3>
              {hasRelatives && (
                <button className="text-sm text-ink-3 hover:text-ink" onClick={() => setEditingLinks((v) => !v)}>
                  {editingLinks ? "Done" : "Edit links"}
                </button>
              )}
            </div>
            {!hasRelatives && <p className="text-sm text-ink-3">Not connected to anyone yet.</p>}
            {section("Parents", parents, "parent")}
            {section(partners.length > 1 ? "Partners" : "Partner", partners, "partner")}
            {section("Siblings", siblings, "sibling")}
            {section("Children", children, "child")}

            <div>
              <h3 className="eyebrow">Add a relative</h3>
              <p className="mt-1 mb-2 text-xs text-ink-3">Including family who aren&apos;t on the app or have passed away.</p>
              <div className="flex flex-wrap gap-2">
                {(["parent", "partner", "sibling", "child"] as const).map((rel) => (
                  <button
                    key={rel}
                    className="btn-ghost py-1.5"
                    disabled={rel === "parent" && parents.length >= 2}
                    onClick={() => setDialog({ kind: "add", relation: rel })}
                  >
                    <PlusIcon className="h-4 w-4" /> {rel[0].toUpperCase() + rel.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && <p className="mt-4 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

          {canDelete && (
            <div className="mt-8 border-t border-line pt-4">
              <button className="text-sm text-ink-3 hover:text-danger" onClick={remove}>
                {isMe ? "Delete my card" : "Delete this card"}
              </button>
            </div>
          )}
        </div>
      </aside>

      {dialog?.kind === "edit" && <EditPersonDialog person={person} onClose={() => setDialog(null)} />}
      {dialog?.kind === "add" && <AddRelativeDialog target={person} relation={dialog.relation} onClose={() => setDialog(null)} />}
      {dialog?.kind === "connect" && me && <ConnectMeDialog me={me} target={person} onClose={() => setDialog(null)} />}
      {dialog?.kind === "link" && <PersonalLinkDialog person={person} self={isMe} onClose={() => setDialog(null)} />}
      {dialog?.kind === "relation" && (
        <RelationDialog initialA={person.id} initialB={me && !isMe ? me.id : null} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
