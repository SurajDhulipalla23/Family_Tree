"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function JoinLinkForm() {
  const router = useRouter();
  const [value, setValue] = useState("");

  return (
    <form
      className="mt-3 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const code = value.trim().match(/join\/([^/?#\s]+)/)?.[1] ?? value.trim();
        if (code) router.push(`/join/${encodeURIComponent(code)}`);
      }}
    >
      <input className="field" value={value} onChange={(e) => setValue(e.target.value)} placeholder="https://…/join/…" />
      <button className="btn-primary shrink-0">Join</button>
    </form>
  );
}
