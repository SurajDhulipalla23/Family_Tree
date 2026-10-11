"use client";

import { useEffect, useRef, useState } from "react";
import { namedAsTree, treeTitle } from "@/lib/family";
import type { Person } from "@/lib/types";
import { useFamily } from "./FamilyProvider";
import { Modal } from "./Modal";

type LinkState = { url: string | null; error: string | null };

/** Plain-language versions of the reasons the database refuses to hand out a link. */
export function linkError(message: string | undefined) {
  if (!message) return "Couldn't get the link. Try again.";
  if (message.includes("email sign-in")) return "This card is protected: its owner signs in with their email, so only they can get this link.";
  if (message.includes("belongs to an admin")) return "This card belongs to an admin, so only they can get its link.";
  if (message.includes("already in use")) return "This card is already in use, so only an admin can get its link.";
  if (message.includes("Joining is paused")) return "Joining is paused, so only an admin can send links right now.";
  return message;
}

/** Fetches (creating it on first use) the secret link that opens the tree as this card. */
function usePersonalLink(personId: string): LinkState {
  const { supabase } = useFamily();
  const [state, setState] = useState<LinkState>({ url: null, error: null });

  useEffect(() => {
    let live = true;
    supabase.rpc("card_link_token", { person: personId }).then(({ data, error }) => {
      if (!live) return;
      if (error || !data) {
        setState({ url: null, error: linkError(error?.message) });
      } else {
        setState({ url: `${window.location.origin}/k/${data}`, error: null });
      }
    });
    return () => {
      live = false;
    };
  }, [supabase, personId]);

  return state;
}

/** The link itself, with copy and share buttons. */
export function PersonalLinkBox({ person, self }: { person: Person; self: boolean }) {
  const { family } = useFamily();
  const { url, error } = usePersonalLink(person.id);
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const first = person.full_name.split(/\s+/)[0];
  const message = self
    ? `My personal link to ${namedAsTree(family.name) ? "" : "the "}${treeTitle(family.name)}: ${url}`
    : `Hi ${first}! Here's your own link to our family tree. Tap it to see your card and the rest of the family: ${url}`;

  if (error) return <p className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>;

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Some in-app browsers block the clipboard; select the text so it can be copied by hand.
      field.current?.select();
    }
  }

  return (
    <div>
      <div className="flex gap-2">
        <input
          ref={field}
          className="field font-mono text-sm"
          readOnly
          value={url ?? "Getting the link…"}
          onFocus={(e) => e.target.select()}
          aria-label={self ? "Your personal link" : `${person.full_name}'s personal link`}
        />
        <button className="btn-primary shrink-0" disabled={!url} onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {url && typeof navigator !== "undefined" && "share" in navigator && (
        <button
          className="btn-ghost mt-3"
          onClick={() => navigator.share({ title: treeTitle(family.name), text: message }).catch(() => {})}
        >
          {self ? "Send it to myself…" : `Send to ${first}…`}
        </button>
      )}
    </div>
  );
}

export function PersonalLinkDialog({ person, self, onClose }: { person: Person; self: boolean; onClose: () => void }) {
  const first = person.full_name.split(/\s+/)[0];
  return (
    <Modal title={self ? "Your personal link" : `A link for ${first}`} onClose={onClose}>
      <p className="mb-4 text-ink-2">
        {self
          ? "This link opens your card on any phone, tablet, or computer. Send it to yourself, so you can get back in if this device ever forgets you."
          : `This link opens the family tree as ${person.full_name}, with no sign-up and no password. ${first} can use it again any time, on any device, even while joining is paused.`}
      </p>
      <PersonalLinkBox person={person} self={self} />
      <p className="mt-5 text-xs text-ink-3">
        {self
          ? "Anyone who opens it can edit your card, so keep it to yourself."
          : `Send it to ${first} directly, not in a group: anyone who opens it can edit ${first}'s card.`}
      </p>
    </Modal>
  );
}
