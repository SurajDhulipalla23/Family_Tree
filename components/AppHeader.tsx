"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Avatar } from "./Avatar";
import { BirthdaysDialog, useUpcomingBirthdays } from "./BirthdaysDialog";
import { useFamily } from "./FamilyProvider";
import { CakeIcon, CardsIcon, GlobeIcon, LinkIcon, TreeIcon, UserIcon } from "./Icons";
import { InviteDialog } from "./InviteDialog";

const TABS = [
  { href: "/tree", label: "Tree", Icon: TreeIcon },
  { href: "/people", label: "People", Icon: CardsIcon },
  { href: "/map", label: "Map", Icon: GlobeIcon },
];

export function AppHeader() {
  const { family, me, people } = useFamily();
  const pathname = usePathname();
  const [dialog, setDialog] = useState<"invite" | "birthdays" | null>(null);
  const thisWeek = useUpcomingBirthdays().filter((b) => b.inDays <= 7).length;

  return (
    <header className="relative z-40 h-16 shrink-0 border-b border-line bg-paper">
      <div className="flex h-full items-center gap-3 px-4 sm:px-6">
        <Link href="/tree" className="min-w-0 flex-1 sm:flex-none">
          <span className="block truncate font-serif text-xl">{family.name}</span>
          <span className="block text-xs text-ink-3">
            {people.length} {people.length === 1 ? "person" : "people"}
          </span>
        </Link>

        <nav className="hidden flex-1 justify-center gap-1 sm:flex" aria-label="Views">
          {TABS.map(({ href, label, Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition-colors ${
                  active ? "bg-ink text-paper" : "text-ink-2 hover:bg-surface-2"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            className="btn-ghost relative px-3"
            onClick={() => setDialog("birthdays")}
            aria-label={thisWeek > 0 ? `Birthdays, ${thisWeek} in the next 7 days` : "Birthdays"}
          >
            <CakeIcon className="h-4 w-4" />
            <span className="hidden lg:inline">Birthdays</span>
            {thisWeek > 0 && (
              <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-warm px-1 text-[10px] font-semibold text-paper">
                {thisWeek}
              </span>
            )}
          </button>
          <button className="btn-ghost px-3" onClick={() => setDialog("invite")}>
            <LinkIcon className="h-4 w-4" />
            <span className="hidden md:inline">Invite</span>
          </button>
          <Link
            href="/me"
            className="flex items-center gap-2 rounded-full border border-line bg-surface p-1 hover:bg-surface-2 md:pr-3"
            aria-label="My card"
          >
            {me ? (
              <Avatar person={me} size={30} />
            ) : (
              <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-warm-soft text-warm">
                <UserIcon className="h-4 w-4" />
              </span>
            )}
            <span className="hidden text-sm font-medium md:inline">{me ? "My card" : "Add my card"}</span>
          </Link>
        </div>
      </div>
      {dialog === "invite" && <InviteDialog onClose={() => setDialog(null)} />}
      {dialog === "birthdays" && <BirthdaysDialog onClose={() => setDialog(null)} />}
    </header>
  );
}

/** Bottom tab bar for phones, where the header has no room for labelled tabs. */
export function MobileTabs() {
  const pathname = usePathname();
  return (
    <nav className="grid shrink-0 grid-cols-3 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] sm:hidden" aria-label="Views">
      {TABS.map(({ href, label, Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex flex-col items-center gap-0.5 py-2 text-xs font-medium ${active ? "text-ink" : "text-ink-3"}`}
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
