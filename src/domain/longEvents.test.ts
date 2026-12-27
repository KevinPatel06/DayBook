// iPhone events that run over several days count on every one of them.
import { localISO, routineState } from '../test/fixtures';
import { mergeImport } from './calendar';
import { comingFrom, everythingAhead } from './coming';
import { assembleDay, eventEnd, eventSpan, visibleEvents } from './day';
import { nextUp } from './next';
import type { AppState } from './types';
import { emptyState, generateDayRecord } from './template';

const span = (start: string, end: string, allDay: boolean) => ({ start, end, allDay, date: start.slice(0, 10) });
const now = new Date(2026, 10, 7, 9, 0); // Saturday
const cals = [{ id: 'a', title: 'Cal A' }];
const raw = (id: string, start: string, end: string, allDay: boolean) => ({ id, calendarId: 'a', title: id, startDate: start, endDate: end, allDay });

function state(base: AppState = emptyState()): AppState {
  const days = Object.fromEntries(['2026-11-06', '2026-11-07'].map((d) => [d, generateDayRecord(base.template, d)]));
  return mergeImport({ ...base, days }, cals, [
    raw('Trip', localISO(2026, 11, 6), localISO(2026, 11, 8, 23, 59), true),
    raw('Conference', localISO(2026, 11, 6, 9), localISO(2026, 11, 8, 17), false),
    raw('Late party', localISO(2026, 11, 6, 21), localISO(2026, 11, 7, 2), false),
  ], now);
}

test('the last day, whichever way the end is written', () => {
  expect(eventEnd(span(localISO(2026, 11, 6), localISO(2026, 11, 9), true))).toBe('2026-11-08'); // midnight after
  expect(eventEnd(span(localISO(2026, 11, 6), localISO(2026, 11, 8, 23, 59), true))).toBe('2026-11-08');
  expect(eventEnd(span(localISO(2026, 11, 6), localISO(2026, 11, 7), true))).toBe('2026-11-06');
  expect(eventEnd(span(localISO(2026, 11, 6), localISO(2026, 11, 6), true))).toBe('2026-11-06');
  expect(eventEnd(span(localISO(2026, 11, 6, 21), localISO(2026, 11, 7, 2), false))).toBe('2026-11-06'); // a late night is one day
});

test('later days show it as day 2 of 3; a late night stays on its own day', () => {
  const s = state();
  const on = (d: string) => visibleEvents(s, d).map((e) => e.title);
  expect(on('2026-11-05')).toEqual([]);
  expect(on('2026-11-06')).toEqual(['Trip', 'Conference', 'Late party']);
  expect(on('2026-11-07')).toEqual(['Trip', 'Conference']);
  expect(on('2026-11-08')).toEqual(['Trip', 'Conference']);
  expect(on('2026-11-09')).toEqual([]);
  const trip = s.calendar.events[0];
  expect(eventSpan(trip, '2026-11-06')).toBeUndefined();
  expect(eventSpan(trip, '2026-11-07')).toEqual({ day: 2, of: 3 });
  // A timed one has no time of its own on the later days.
  expect(assembleDay(s, '2026-11-07').allDay.map((e) => e.type === 'event' && [e.event.title, e.span])).toEqual([
    ['Trip', { day: 2, of: 3 }],
    ['Conference', { day: 2, of: 3 }],
  ]);
});

test('history keeps it on each day, and it is still coming up while it lasts', () => {
  const s = state(routineState());
  expect(s.days['2026-11-07'].events!.map((e) => e.title)).toEqual(['Trip', 'Conference']);
  const ahead = comingFrom(everythingAhead(s, '2026-11-07'), '2026-11-07');
  expect(ahead.map((c) => [c.title, c.time])).toEqual([['Trip', 'Day 2 of 3'], ['Conference', 'Day 2 of 3']]);
  expect(nextUp(state(), now).line).toBe('Today');
});
