import { useIsFocused } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { type ISODate, toISODate } from '../lib/dates';

// One clock for every screen. It ticks as each minute begins, and only while something on screen needs it.
let now = new Date();
let timer: ReturnType<typeof setTimeout> | null = null;
let app: { remove(): void } | null = null;
const listeners = new Set<() => void>();

const minute = (d: Date) => Math.floor(d.getTime() / 60_000);

/** Moves the clock on, if a new minute has begun. */
function look(): void {
  const next = new Date();
  if (minute(next) === minute(now)) return;
  now = next;
  listeners.forEach((l) => l());
}

function wait(): void {
  timer = setTimeout(() => {
    look();
    wait();
  }, 60_050 - (Date.now() % 60_000));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    wait();
    app = AppState.addEventListener('change', (state) => {
      if (state === 'active') look();
    });
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    if (timer) clearTimeout(timer);
    timer = null;
    app?.remove();
    app = null;
  };
}

/** A screen underneath another one keeps the time it had; it catches up as it comes back. */
const paused = () => () => {};

function current(): Date {
  // With nobody listening the clock stands still, so check it on the way in.
  if (listeners.size === 0 && minute(new Date()) !== minute(now)) now = new Date();
  return now;
}

/** The current time, to the minute. */
export function useNow(): Date {
  return useSyncExternalStore(useIsFocused() ? subscribe : paused, current);
}

/** Today's date. Redraws only when the day changes. */
export function useToday(): ISODate {
  return useSyncExternalStore(useIsFocused() ? subscribe : paused, () => toISODate(current()));
}
