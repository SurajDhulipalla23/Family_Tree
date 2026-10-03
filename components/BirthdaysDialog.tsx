"use client";

import Link from "next/link";
import { useMemo } from "react";
import { countdown, upcomingBirthdays, type UpcomingBirthday } from "@/lib/birthdays";
import { MONTHS } from "@/lib/family";
import { useToday } from "@/lib/useToday";
import { Avatar } from "./Avatar";
import { useFamily } from "./FamilyProvider";
import { Modal } from "./Modal";

/** Everyone's next birthday, soonest first. Empty until the viewer's date is known. */
export function useUpcomingBirthdays() {
  const { people } = useFamily();
  const today = useToday();
  return useMemo(() => (today ? upcomingBirthdays(people, today) : []), [people, today]);
}

export function BirthdaysDialog({ onClose }: { onClose: () => void }) {
  const { people, me, select } = useFamily();
  const today = useToday();
  const birthdays = useUpcomingBirthdays();

  const groups = useMemo(() => {
    const out: { label: string; items: UpcomingBirthday[] }[] = [];
    for (const b of birthdays) {
      const label =
        b.inDays === 0
          ? "Today"
          : b.inDays <= 7
            ? "Next 7 days"
            : MONTHS[b.on.month - 1] + (b.on.year !== today?.year ? ` ${b.on.year}` : "");
      const last = out[out.length - 1];
      if (last?.label === label) last.items.push(b);
      else out.push({ label, items: [b] });
    }
    return out;
  }, [birthdays, today]);

  const hasBirthday = (p: { birth_month: number | null; birth_day: number | null }) => Boolean(p.birth_month && p.birth_day);
  const missing = people.filter((p) => !p.deceased && !hasBirthday(p)).length;

  return (
    <Modal title="Birthdays" onClose={onClose}>
      {groups.length === 0 && (
        <p className="py-6 text-center text-ink-3">
          No birthdays yet. They show up here once people add the day and month to their cards.
        </p>
      )}

      <div className="space-y-5">
        {groups.map((group) => (
          <section key={group.label}>
            <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-ink-3 uppercase">{group.label}</h3>
            <ul className={`overflow-hidden rounded-xl border ${group.label === "Today" ? "border-warm/40 bg-warm-soft" : "border-line"}`}>
              {group.items.map(({ person, inDays, on, turns }) => (
                <li key={person.id} className="border-b border-line last:border-b-0">
                  <button
                    onClick={() => {
                      onClose();
                      select(person.id);
                    }}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-surface-2"
                  >
                    <Avatar person={person} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">
                        {person.full_name}
                        {person.id === me?.id && <span className="ml-1.5 text-xs font-semibold text-accent uppercase">you</span>}
                      </span>
                      <span className="block truncate text-sm text-ink-2">
                        {MONTHS[on.month - 1]} {on.day}
                        {turns !== null && ` · turns ${turns}`}
                      </span>
                    </span>
                    {inDays <= 30 && (
                      <span className={`shrink-0 text-sm ${inDays === 0 ? "font-semibold text-warm" : "text-ink-3"}`}>
                        {countdown(inDays)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {me && !hasBirthday(me) ? (
        <p className="mt-5 text-sm text-ink-2">
          Your own birthday isn&apos;t on your card yet.{" "}
          <Link href="/me" onClick={onClose} className="font-semibold text-accent underline underline-offset-2">
            Add it
          </Link>
        </p>
      ) : (
        missing > 0 && (
          <p className="mt-5 text-xs text-ink-3">
            {missing} {missing === 1 ? "person hasn't" : "people haven't"} added a birthday yet.
          </p>
        )
      )}
    </Modal>
  );
}
