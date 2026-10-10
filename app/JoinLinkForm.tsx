"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Takes a pasted family invite link, personal link, or bare invite code. */
export function JoinLinkForm() {
  const router = useRouter();
  const [value, setValue] = useState("");

  return (
    <form
      className="mt-3 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const text = value.trim();
        const personal = text.match(/\/k\/([^/?#\s]+)/)?.[1];
        const code = text.match(/join\/([^/?#\s]+)/)?.[1] ?? text;
        if (personal) router.push(`/k/${encodeURIComponent(personal)}`);
        else if (code) router.push(`/join/${encodeURIComponent(code)}`);
      }}
    >
      <input className="field" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Paste your link" aria-label="Your link" />
      <button className="btn-primary shrink-0">Open</button>
    </form>
  );
}
