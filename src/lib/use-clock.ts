"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let nowMs: number | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

function refreshClock() {
  nowMs = Date.now();
  listeners.forEach((listener) => listener());
}

function subscribeToClock(listener: () => void) {
  listeners.add(listener);

  if (listeners.size === 1) {
    refreshClock();
    timer = setInterval(refreshClock, 1000);
    window.addEventListener("focus", refreshClock);
    document.addEventListener("visibilitychange", refreshClock);
  }

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0) {
      if (timer !== null) clearInterval(timer);
      timer = null;
      nowMs = null;
      window.removeEventListener("focus", refreshClock);
      document.removeEventListener("visibilitychange", refreshClock);
    }
  };
}

function getClientTime() {
  return nowMs;
}

function getServerTime(): null {
  return null;
}

/** A shared live clock, populated after hydration and refreshed on tab return. */
export function useClock(): number | null {
  return useSyncExternalStore(subscribeToClock, getClientTime, getServerTime);
}
