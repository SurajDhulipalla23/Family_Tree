"use client";

import { useState } from "react";
import { treeTitle } from "@/lib/family";
import { useFamily } from "./FamilyProvider";
import { Modal } from "./Modal";

export function InviteDialog({ onClose }: { onClose: () => void }) {
  const { family, isAdmin } = useFamily();
  const [copied, setCopied] = useState<"link" | "message" | null>(null);
  const link = `${window.location.origin}/join/${family.join_code}`;
  const message = `I'm putting together our family tree. Add a quick card about yourself (where you live, what you're up to) and connect yourself to the family: ${link}`;

  async function copy(text: string, what: "link" | "message") {
    await navigator.clipboard.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <Modal title="Invite family" onClose={onClose}>
      {!family.joining_open && (
        <p className="mb-4 rounded-xl bg-warm-soft px-3 py-2 text-sm text-warm">
          Joining is paused, so this link won&apos;t let anyone new in right now.{" "}
          {isAdmin ? "You can turn it back on under Manage." : "Ask an admin if someone needs to be added."}
        </p>
      )}
      <p className="text-ink-2">
        Send this link to relatives, for example in the family group chat. Anyone who opens it can join with one tap, add their own card, and invite others in turn.
      </p>
      <div className="mt-4 flex gap-2">
        <input className="field font-mono text-sm" readOnly value={link} onFocus={(e) => e.target.select()} />
        <button className="btn-primary shrink-0" onClick={() => copy(link, "link")}>
          {copied === "link" ? "Copied" : "Copy"}
        </button>
      </div>

      <div className="mt-5 rounded-xl bg-surface-2 p-4 text-sm text-ink-2">{message}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-ghost" onClick={() => copy(message, "message")}>
          {copied === "message" ? "Copied" : "Copy message"}
        </button>
        {typeof navigator !== "undefined" && "share" in navigator && (
          <button
            className="btn-ghost"
            onClick={() => navigator.share({ title: treeTitle(family.name), text: message }).catch(() => {})}
          >
            Share…
          </button>
        )}
      </div>
      <p className="mt-5 text-xs text-ink-3">Keep the link within the family: anyone who has it can join and see everyone&apos;s cards.</p>
    </Modal>
  );
}
