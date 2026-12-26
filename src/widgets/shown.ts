// Remembers what each widget was last given, so it's only redrawn when it would look different. iOS wakes a
// widget, draws every moment of it and saves the pictures each time it's handed something: that's battery.

/** When something starts showing, in milliseconds, and a short fingerprint of what it is. */
export type Moment = [at: number, look: string];

/** A 53-bit hash (cyrb53): enough to tell a widget's contents apart. */
export function fingerprint(value: unknown): string {
  const text = JSON.stringify(value);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** What shows at `now`, then each change after it. */
function from(list: Moment[], now: number): Moment[] {
  const past = list.filter(([at]) => at <= now);
  const start = past[past.length - 1] ?? list[0];
  const out: Moment[] = start ? [[now, start[1]]] : [];
  for (const m of list) if (m[0] > now && m[1] !== out[out.length - 1]?.[1]) out.push(m);
  return out;
}

const endOf = (list: Moment[]) => list[list.length - 1]?.[0] ?? 0;

/**
 * True when what a widget already has shows the same as `next` from now on. It may run out a little sooner, as
 * yesterday's does, but not less than half as far ahead.
 */
export function stillGood(had: Moment[] | undefined, next: Moment[], now: number): boolean {
  if (!had?.length || !next.length) return false;
  const until = endOf(had);
  if (Math.max(0, until - now) * 2 < endOf(next) - now) return false;
  const a = from(had, now);
  const b = from(next, now).filter(([at], i) => i === 0 || at <= until);
  return a.length === b.length && a.every(([at, look], i) => at === b[i][0] && look === b[i][1]);
}
