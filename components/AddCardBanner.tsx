"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFamily } from "./FamilyProvider";

/** Nudges someone through the two steps of joining: make a card, then connect it to a relative. */
export function AddCardBanner() {
  const { me, people, graph } = useFamily();
  const pathname = usePathname();
  if (pathname === "/me") return null;

  if (!me) {
    return (
      <div className="shrink-0 border-b border-line bg-accent-soft px-4 py-2.5 text-center text-sm">
        You&apos;re not on the tree yet.{" "}
        <Link href="/me" className="font-semibold text-accent underline underline-offset-2">
          Add your card
        </Link>{" "}
        so family can find you.
      </div>
    );
  }

  const connected = graph.parentsOf(me.id).length + graph.childrenOf(me.id).length + graph.partnersOf(me.id).length > 0;
  if (connected || people.length < 2) return null;
  return (
    <div className="shrink-0 border-b border-line bg-accent-soft px-4 py-2.5 text-center text-sm">
      One step left: your card isn&apos;t connected to anyone yet.{" "}
      <Link href="/me" className="font-semibold text-accent underline underline-offset-2">
        Connect to a relative
      </Link>{" "}
      so you show up in the right place.
    </div>
  );
}
