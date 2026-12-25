import type { AppSettings } from '../../shared/types';
import { createApi } from './api';
import { call, installBridge, tell } from './bridge';

/** Sets up `window.api` before React renders. */
export function bootstrapPlatform(): void {
  installBridge();
  (window as unknown as { api: unknown }).api = createApi();
}

export type HapticKind = 'tap' | 'select' | 'success' | 'warning';

/** A light buzz (tap = press, select = toggle, success/warning = a save or an error). */
export function haptic(kind: HapticKind): void {
  tell('app:haptic', kind);
}

/** The app matches the clock and battery at the top to the page's light or dark look. */
export function setStatusBar(theme: 'light' | 'dark'): void {
  tell('app:theme', theme);
}

/** (Re)schedules the repeating reminders after a settings change. */
export async function scheduleReminders(_settings: AppSettings): Promise<void> {
  tell('app:reminders');
}

/** Back to DayBook's home screen. */
export function goHome(): void {
  tell('app:home');
}

/**
 * Whether a swipe from the left edge should leave the budget for home. Only on
 * the three main tabs with nothing open; anywhere else the page's own
 * swipe-back handles it.
 */
export function setSwipeHome(on: boolean): void {
  tell('app:swipe-home', on);
}

/** Copies text through the phone; a page in a local file may not use the clipboard itself. */
export function copyText(text: string): Promise<void> {
  return call<void>('app:copy', text);
}
