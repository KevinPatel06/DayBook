// The little calendar on the Plan tile and the Plan widget.
import { dayCards } from '../domain/week';
import type { AppState, ISODate } from '../domain/types';
import { addDays } from '../lib/dates';
import type { DayCell } from './pictures';

/** Four rows of five days. Today sits in the second row, fourth across, where the tile's edge never cuts it. */
export function planCells(s: AppState, today: ISODate, cards = (date: ISODate) => dayCards(s, date, today).filter((c) => c.source !== 'routine')): DayCell[] {
  return Array.from({ length: 20 }, (_, i) => {
    const date = addDays(today, (Math.floor(i / 5) - 1) * 7 + (i % 5) - 3);
    const own = cards(date);
    const has = own.some((c) => c.kind === 'birthday') ? 'birthday' : own.length ? 'plan' : null;
    return { key: date, day: Number(date.slice(8)), isToday: date === today, ...(has ? { has } : {}) };
  });
}
