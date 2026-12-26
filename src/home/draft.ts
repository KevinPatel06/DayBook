// What's typed in Add anything but not saved yet. Home, the Add sheet and the widget all show the same draft,
// and it's still there if DayBook closes before you save.
import Storage from 'expo-sqlite/kv-store';

import { type AddKind, KINDS } from './parse';

export interface Draft {
  text: string;
  /** Kinds the owner changed, by the item's text. */
  picks: Record<string, AddKind>;
}

const KEY = 'add-anything-draft';
const EMPTY: Draft = { text: '', picks: {} };
let draft: Draft | null = null;
let stored = '';
const listeners = new Set<() => void>();

function read(): Draft {
  try {
    stored = Storage.getItemSync(KEY) ?? '';
    const d = stored ? (JSON.parse(stored) as Partial<Draft>) : null;
    if (typeof d?.text !== 'string') return EMPTY;
    const picks = Object.entries(d.picks ?? {}).filter(([, kind]) => KINDS.includes(kind));
    return { text: d.text, picks: Object.fromEntries(picks) };
  } catch (e) {
    console.warn('Could not read the draft', e);
    return EMPTY;
  }
}

/** The draft with only what couldn't be saved. */
export function keepLeft(draft: Draft, left: string[]): Draft {
  return { text: left.join(', '), picks: Object.fromEntries(Object.entries(draft.picks).filter(([raw]) => left.includes(raw))) };
}

export const getDraft = (): Draft => (draft ??= read());

export function setDraft(next: Draft): void {
  // Picks belong to what's typed; an emptied box starts fresh.
  draft = next.text.trim() ? next : { text: next.text, picks: {} };
  listeners.forEach((l) => l());
}

export function onDraft(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Writes the draft down. Called a moment after typing stops, not on every letter. */
export function storeDraft(): void {
  const next = getDraft().text.trim() ? JSON.stringify(getDraft()) : '';
  if (next === stored) return;
  try {
    if (next) Storage.setItemSync(KEY, next);
    else Storage.removeItemSync(KEY);
    stored = next;
  } catch (e) {
    console.warn('Could not store the draft', e);
  }
}
