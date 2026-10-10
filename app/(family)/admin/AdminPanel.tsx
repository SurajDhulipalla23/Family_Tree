"use client";

import { useCallback, useEffect, useState } from "react";
import { useFamily } from "@/components/FamilyProvider";
import { friendlyError } from "@/lib/family";

type Member = {
  user_id: string;
  joined_at: string;
  is_admin: boolean;
  email: string | null;
  card_id: string | null;
  card_name: string | null;
};

const joinedOn = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export function AdminPanel() {
  const { supabase, userId, family, refresh, select } = useFamily();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const show = useCallback((result: { data: unknown; error: { message: string } | null }) => {
    if (result.error) setError(friendlyError(result.error.message));
    else setMembers(result.data as Member[]);
  }, []);
  const load = async () => show(await supabase.rpc("admin_members"));

  useEffect(() => {
    let live = true;
    supabase.rpc("admin_members").then((result) => {
      if (live) show(result);
    });
    return () => {
      live = false;
    };
  }, [supabase, show]);

  /** Runs one admin action, then reloads everything it could have changed. */
  async function act(action: () => PromiseLike<{ error: { message: string } | null }>, done?: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error } = await action();
    if (error) setError(friendlyError(error.message));
    else if (done) setNotice(done);
    await Promise.all([load(), refresh()]);
    setBusy(false);
  }

  function replaceLink() {
    if (!confirm("Replace the invite link? The current one stops working straight away. Everyone already in keeps access.")) return;
    void act(() => supabase.rpc("replace_join_code"), "The invite link was replaced. Copy the new one from Invite.");
  }

  function remove(m: Member) {
    const name = m.card_name ?? "this person";
    const msg = m.card_name
      ? `Remove ${name}? They are signed out on every device and their personal link stops working. Their card stays on the tree, and you can send them a new link later.`
      : "Remove this person? They are signed out on every device.";
    if (!confirm(msg)) return;
    void act(
      () => supabase.rpc("remove_member", { member: m.user_id }),
      family.joining_open
        ? `Removed. If they still have the invite link they can join again, so replace the link or pause joining.`
        : "Removed.",
    );
  }

  const others = members?.filter((m) => m.user_id !== userId) ?? [];
  const noCard = others.filter((m) => !m.card_id).length;

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl sm:text-4xl">Manage</h1>
      <p className="mt-2 text-ink-2">Only admins see this page.</p>

      {error && <p className="mt-5 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      {notice && <p className="mt-5 rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent">{notice}</p>}

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl">Joining is {family.joining_open ? "open" : "paused"}</h2>
            <p className="mt-1 text-sm text-ink-2">
              {family.joining_open
                ? "Anyone who has the invite link can join with one tap."
                : "The invite link lets nobody in. You can still bring people in one at a time: add their card, then send them its personal link."}
            </p>
          </div>
          <button
            className={family.joining_open ? "btn-ghost shrink-0" : "btn-primary shrink-0"}
            disabled={busy}
            onClick={() => act(() => supabase.rpc("set_joining_open", { open: !family.joining_open }))}
          >
            {family.joining_open ? "Pause joining" : "Open joining"}
          </button>
        </div>
        <div className="mt-5 border-t border-line pt-4">
          <button className="text-sm text-ink-2 underline underline-offset-2 hover:text-ink" disabled={busy} onClick={replaceLink}>
            Replace the invite link
          </button>
          <p className="mt-1 text-xs text-ink-3">Use this if the link reached someone it shouldn&apos;t have.</p>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="font-display text-xl">Who has access</h2>
        <p className="mt-1 text-sm text-ink-2">
          {members === null
            ? "Loading…"
            : `${members.length} ${members.length === 1 ? "person" : "people"}, newest first.${
                noCard > 0 ? ` ${noCard} joined without adding a card yet.` : ""
              }`}
        </p>
        <ul className="mt-4 divide-y divide-line">
          {members?.map((m) => {
            const self = m.user_id === userId;
            return (
              <li key={m.user_id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-full sm:basis-0">
                  <p className="truncate font-medium">
                    {m.card_id ? (
                      <button className="hover:underline" onClick={() => select(m.card_id)}>
                        {m.card_name}
                      </button>
                    ) : (
                      <span className="text-ink-2">No card yet</span>
                    )}
                    {self && <span className="ml-2 text-sm font-normal text-ink-3">you</span>}
                    {m.is_admin && (
                      <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">Admin</span>
                    )}
                  </p>
                  <p className="truncate text-xs text-ink-3">
                    Joined {joinedOn(m.joined_at)} · {m.email ?? "by link"}
                  </p>
                </div>
                {!self && (
                  <div className="flex shrink-0 gap-2">
                    <button
                      className="btn-ghost py-1.5 text-sm"
                      disabled={busy}
                      onClick={() => act(() => supabase.rpc("set_member_admin", { member: m.user_id, admin: !m.is_admin }))}
                    >
                      {m.is_admin ? "Remove admin" : "Make admin"}
                    </button>
                    <button className="btn-danger py-1.5 text-sm" disabled={busy} onClick={() => remove(m)}>
                      Remove
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <p className="mt-6 text-sm text-ink-3">
        As an admin you can also delete any card or connection from the card itself, and get the personal link for any card, for example
        to help someone back in on a new phone.
      </p>
    </div>
  );
}
