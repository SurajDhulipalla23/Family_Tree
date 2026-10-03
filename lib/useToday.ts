"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Day } from "./birthdays";

function subscribe(onChange: () => void) {
  // Re-check now and then so a page left open overnight rolls over to the new day.
  const timer = setInterval(onChange, 60_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

function dayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

const onServer = () => null;

/** Today in the viewer's own time zone. Null on the server, which can't know it. */
export function useToday(): Day | null {
  const key = useSyncExternalStore(subscribe, dayKey, onServer);
  return useMemo(() => {
    if (!key) return null;
    const [year, month, day] = key.split("-").map(Number);
    return { year, month, day };
  }, [key]);
}
