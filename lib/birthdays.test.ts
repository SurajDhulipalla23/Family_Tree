import assert from "node:assert/strict";
import { test } from "node:test";
import { countdown, upcomingBirthdays } from "./birthdays.ts";
import type { Person } from "./types.ts";

const person = (full_name: string, month: number | null, day: number | null, year: number | null = null, deceased = false) =>
  ({ id: full_name, full_name, birth_month: month, birth_day: day, birth_year: year, deceased }) as Person;

const today = { year: 2026, month: 12, day: 18 };

test("orders by the next birthday and works out ages", () => {
  const list = upcomingBirthdays(
    [
      person("yesterday", 12, 17, 2000),
      person("valentine", 2, 14, 1999),
      person("tomorrow", 12, 19),
      person("today", 12, 18, 1990),
    ],
    today,
  );
  assert.deepEqual(
    list.map((b) => [b.person.full_name, b.inDays, b.turns]),
    [
      ["today", 0, 36],
      ["tomorrow", 1, null],
      ["valentine", 58, 28],
      ["yesterday", 364, 27],
    ],
  );
  assert.deepEqual(list[2].on, { year: 2027, month: 2, day: 14 });
});

test("leaves out anyone without a full date, or who has passed away", () => {
  const list = upcomingBirthdays(
    [
      person("month only", 6, null, 1950),
      person("year only", null, null, 1950),
      person("passed away", 1, 5, 1940, true),
      person("ancestor not marked", 1, 5, 1850),
    ],
    today,
  );
  assert.deepEqual(list, []);
});

test("Feb 29 falls on Feb 28 in ordinary years", () => {
  const leapling = [person("leapling", 2, 29, 2000)];
  assert.deepEqual(upcomingBirthdays(leapling, today)[0].on, { year: 2027, month: 2, day: 28 });
  assert.deepEqual(upcomingBirthdays(leapling, { year: 2028, month: 1, day: 1 })[0].on, { year: 2028, month: 2, day: 29 });
});

test("a baby born this year has no age on the day itself", () => {
  assert.equal(upcomingBirthdays([person("newborn", 12, 18, 2026)], today)[0].turns, null);
});

test("countdown wording", () => {
  assert.equal(countdown(0), "Today");
  assert.equal(countdown(1), "Tomorrow");
  assert.equal(countdown(12), "In 12 days");
});
