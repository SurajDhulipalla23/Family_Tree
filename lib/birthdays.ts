import type { Person } from "./types";

export type Day = { year: number; month: number; day: number };

export type UpcomingBirthday = {
  person: Person;
  /** Days from today until the next birthday; 0 means today. */
  inDays: number;
  /** The date it will be celebrated on. */
  on: Day;
  /** The age they turn, when the birth year is known. */
  turns: number | null;
};

const DAY_MS = 86_400_000;
// Someone older than this who isn't marked as passed away is almost certainly an
// ancestor whose card is just missing that tick, so keep them out of the list.
const OLDEST_BIRTHDAY = 115;

function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Everyone living with a known day and month of birth, soonest birthday first. */
export function upcomingBirthdays(people: Person[], today: Day): UpcomingBirthday[] {
  const start = Date.UTC(today.year, today.month - 1, today.day);
  const list: UpcomingBirthday[] = [];

  for (const person of people) {
    if (person.deceased || !person.birth_month || !person.birth_day) continue;
    for (const year of [today.year, today.year + 1]) {
      // Feb 29 birthdays are celebrated on Feb 28 in ordinary years.
      const day = person.birth_month === 2 && person.birth_day === 29 && !isLeapYear(year) ? 28 : person.birth_day;
      const inDays = Math.round((Date.UTC(year, person.birth_month - 1, day) - start) / DAY_MS);
      if (inDays < 0) continue;
      const age = person.birth_year ? year - person.birth_year : null;
      if (age !== null && age > OLDEST_BIRTHDAY) break;
      list.push({
        person,
        inDays,
        on: { year, month: person.birth_month, day },
        turns: age !== null && age > 0 ? age : null,
      });
      break;
    }
  }

  return list.sort((x, y) => x.inDays - y.inDays || x.person.full_name.localeCompare(y.person.full_name));
}

/** "Today", "Tomorrow" or "In 5 days". */
export function countdown(inDays: number) {
  if (inDays === 0) return "Today";
  if (inDays === 1) return "Tomorrow";
  return `In ${inDays} days`;
}
