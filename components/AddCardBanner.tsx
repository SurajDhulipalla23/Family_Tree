"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFamily } from "./FamilyProvider";

export function AddCardBanner() {
  const { me } = useFamily();
  const pathname = usePathname();
  if (me || pathname === "/me") return null;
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
