"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Avatar } from "./Avatar";
import { BirthdaysDialog, useUpcomingBirthdays } from "./BirthdaysDialog";
import { useFamily } from "./FamilyProvider";
import { CakeIcon, CardsIcon, GlobeIcon, LinkIcon, LogoMark, ShieldIcon, TreeIcon, UserIcon } from "./Icons";
import { InviteDialog } from "./InviteDialog";

const TABS = [
  { href: "/tree", label: "Tree", Icon: TreeIcon },
  { href: "/people", label: "People", Icon: CardsIcon },
  { href: "/map", label: "Map", Icon: GlobeIcon },
];

export function AppHeader() {
  const { family, me, people, isAdmin } = useFamily();
  const pathname = usePathname();
  const [dialog, setDialog] = useState<"invite" | "birthdays" | null>(null);
  const thisWeek = useUpcomingBirthdays().filter((b) => b.inDays <= 7).length;

  return (
    <header className="relative z-40 h-16 shrink-0 border-b border-line bg-surface">
      <div className="flex h-full items-center gap-3 px-4 sm:px-6">
        <Link href="/tree" className="flex min-w-0 flex-1 items-center gap-3 sm:flex-none">
          <LogoMark className="h-9 w-9 shrink-0" />
          <span className="min-w-0">
            <span className="block truncate font-display text-[17px] leading-tight">{family.name}</span>
            <span className="block text-xs text-ink-3">
              {people.length} {people.length === 1 ? "person" : "people"}
            </span>
          </span>
        </Link>

        <nav className="hidden flex-1 justify-center sm:flex" aria-label="Views">
          <div className="flex gap-1 rounded-[14px] bg-surface-2 p-1">
          {TABS.map(({ href, label, Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2 rounded-[10px] px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active ? "bg-surface text-accent shadow-card" : "text-ink-2 hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
          </div>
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
              <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink ring-2 ring-surface">
                {thisWeek}
              </span>
            )}
          </button>
          <button className="btn-ghost px-3" onClick={() => setDialog("invite")}>
            <LinkIcon className="h-4 w-4" />
            <span className="hidden md:inline">Invite</span>
          </button>
          {isAdmin && (
            <Link href="/admin" className="btn-ghost px-3" aria-label="Manage the family tree">
              <ShieldIcon className="h-4 w-4" />
              <span className="hidden lg:inline">Manage</span>
            </Link>
          )}
          <Link
            href="/me"
            className="flex items-center gap-2 rounded-full border border-line bg-surface p-1 transition-colors hover:border-edge hover:bg-surface-2 md:pr-3.5"
            aria-label="My card"
          >
            {me ? (
              <Avatar person={me} size={30} />
            ) : (
              <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-accent-soft text-accent">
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
    <nav className="grid shrink-0 grid-cols-3 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:hidden" aria-label="Views">
      {TABS.map(({ href, label, Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`relative flex flex-col items-center gap-0.5 py-2 text-xs font-medium ${active ? "text-accent" : "text-ink-3"}`}
          >
            {active && <span className="absolute top-0 h-0.5 w-10 rounded-full bg-accent" />}
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
