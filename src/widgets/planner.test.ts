import { setTickAt } from '../domain/ticks';
import { openDays, startOfDay } from '../domain/lifecycle';
import type { AppState, ImportedEvent, Plan } from '../domain/types';
import { localISO, routineState } from '../test/fixtures';
import { countdown, monthView, nextUpEntries, rightNow, weekGoals } from './planner';

const now = new Date(2026, 10, 4, 12, 0); // Wed Nov 4
const hasEmpty = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'object' && Object.values(v).some(hasEmpty));
const plan = (id: string, date: string, more: Partial<Plan> = {}): Plan => ({ id, title: `Plan ${id}`, date, when: { kind: 'at', time: 19 * 60 + 30 }, kind: 'dinner', note: '', addToCalendar: false, createdAt: 'x', ...more });
const event = (title: string, y: number, m: number, d: number): ImportedEvent => {
  const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return { key: `${title}|${date}`, eventId: title, calendarId: 'a', title, start: localISO(y, m, d), end: localISO(y, m, d), allDay: true, date };
};

/** Wednesday: an evening item for a goal, and one for the morning. Monday has the same goal, not ticked. */
function state(): AppState {
  const s = routineState();
  for (const d of s.template.days) {
    d.items = [];
    d.blocks = [{ id: 'morning', start: 420, end: 720 }, { id: 'afternoon', start: 720, end: 1080, label: 'Work' }, { id: 'evening', start: 1080, end: 1260 }, { id: 'winddown', start: 1260, end: 1380 }];
  }
  s.template.days[0].items = [{ id: 'mon', block: 'evening', title: 'Gym', goal: 'gym' }];
  s.template.days[2].items = [{ id: 'wed', block: 'evening', title: 'Gym', time: 1080, goal: 'gym' }, { id: 'read', block: 'morning', title: 'Read' }];
  s.moves = {};
  s.goalTargets = { gym: 3, trading: 0, cardio: 2 };
  s.plans = {};
  return openDays(s, '2026-11-04');
}

test('countdown lists what is coming, names it for picking, and counts on at midnight', () => {
  const s = state();
  s.plans = { a: plan('a', '2026-11-20', { title: 'Dinner' }), b: plan('b', '2026-12-01', { title: 'Dinner' }), c: plan('c', '2026-11-05', { title: 'Trip', endDate: '2026-11-07' }), old: plan('old', '2026-11-01') };
  s.calendar = { ...s.calendar, calendars: [{ id: 'a', title: 'A', color: '#000', isBirthdays: false }], events: [event('Class', 2026, 11, 9), event('Class', 2026, 11, 16)] };
  const list = countdown(s, now);
  expect(list[0].props.items.map((i) => [i.name, i.days])).toEqual([['Trip', 1], ['Class', 5], ['Dinner, Nov 20th', 16], ['Dinner, Dec 1st', 27]]);
  expect(list[0].props.items[0].when).toBe('Thu, Nov 5th');
  expect(list[2]).toMatchObject({ date: new Date(2026, 10, 6), props: { items: [{ name: 'Trip', days: 0, when: 'Today, Day 2 of 3', date: '2026-11-06' }, {}, {}, {}] } });
  // The next class takes over the day after the first.
  expect(list[6].props.items[0]).toMatchObject({ name: 'Class', days: 6 });
  expect(list.some((e) => hasEmpty(e.props))).toBe(false);
});

test('right now follows the parts of the day', () => {
  const list = rightNow(state(), new Date(2026, 10, 4, 6, 0));
  const say = list.map((e) => [e.date.getDate(), e.date.getHours(), e.props.part, e.props.until, e.props.items.map((i) => i.title).join(), e.props.note]);
  expect(say.slice(0, 6)).toEqual([
    [4, 6, 'Morning', 'from 7:00', 'Read', 'Nothing to tick'],
    [4, 7, 'Morning', 'until 12:00', 'Read', 'Nothing to tick'],
    [4, 12, 'Afternoon', 'until 6:00', '', 'Work'],
    [4, 18, 'Evening', 'until 9:00', 'Gym', 'Nothing to tick'],
    [4, 21, 'Wind down', 'until 11:00', '', 'Nothing to tick'],
    [4, 23, "Day's done", '', '', 'Nothing set for tomorrow'],
  ]);
  expect(list.some((e) => hasEmpty(e.props))).toBe(false);
});

test('week goals: what a box ticks is today first, then the latest missed, and Monday starts over', () => {
  const list = weekGoals(state(), now);
  expect(list[0].props.goals).toEqual([
    { id: 'gym', name: 'Gym', count: 0, target: 3, open: [{ key: 'wed', date: '2026-11-04', day: 'today' }, { key: 'mon', date: '2026-11-02', day: 'Monday' }] },
    { id: 'cardio', name: 'Cardio', count: 0, target: 2, open: [] },
  ]);
  expect(list[5].props.goals[0].open).toEqual([{ key: 'mon', date: '2026-11-09', day: 'today' }]);
  expect(list.some((e) => hasEmpty(e.props))).toBe(false);
});

test('a widget tick counts at the moment it was made, once, and never undoes a newer one', () => {
  const s = state();
  const at = new Date(2026, 10, 4, 19, 0);
  const ticked = setTickAt(s, '2026-11-04', 'wed', true, at);
  expect(ticked.days['2026-11-04'].ticks.wed).toBe(at.toISOString());
  expect(setTickAt(ticked, '2026-11-04', 'wed', true, at)).toBe(ticked);
  expect(setTickAt(ticked, '2026-11-04', 'wed', false, new Date(2026, 10, 4, 18, 0))).toBe(ticked);
  expect(setTickAt(ticked, '2026-11-04', 'wed', false, new Date(2026, 10, 4, 20, 0)).days['2026-11-04'].ticks.wed).toBeUndefined();
  expect(setTickAt(s, '2026-11-04', 'gone', true, at)).toBe(s);
  expect(setTickAt(s, '2026-11-04', 'task:gone', true, at)).toBe(s);
});

test('a Sunday tick still counts when DayBook first opens on Monday', () => {
  const s = state();
  s.settings.lastWeekClosed = '2026-10-26';
  const monday = startOfDay(s, '2026-11-09');
  expect(monday.weeks['2026-11-02'].goals.gym.count).toBe(0);
  const later = setTickAt(monday, '2026-11-04', 'wed', true, new Date(2026, 10, 8, 22, 0));
  expect(later.weeks['2026-11-02'].goals.gym).toEqual({ count: 1, target: 3 });
});

test('month: plans color their days, a trip runs on, and only what is left is counted', () => {
  const s = state();
  s.plans = { a: plan('a', '2026-11-02'), t: plan('t', '2026-11-13', { endDate: '2026-11-17', kind: 'hangout', title: 'Trip' }), e: plan('e', '2026-11-04') };
  const [first, ...rest] = monthView(s, now);
  expect(first.props).toMatchObject({ month: 'November', left: '2 plans left', next: { title: 'Plan e', when: 'Today, 7:30 PM', color: 'amber' } });
  expect(first.props.cells).toHaveLength(42);
  const by = Object.fromEntries(first.props.cells.map((c) => [c.date, c]));
  expect(by['2026-10-26']).toMatchObject({ look: 'out', day: 26 });
  expect(by['2026-11-04']).toMatchObject({ look: 'amber', today: true });
  expect([13, 14, 15, 16, 17].map((d) => [by[`2026-11-${d}`].from, by[`2026-11-${d}`].into])).toEqual([[false, true], [true, true], [true, false], [false, true], [true, false]]);
  // Once tonight's plan has begun, the trip is next.
  expect(rest[0]).toMatchObject({ date: new Date(2026, 10, 4, 19, 30), props: { next: { title: 'Trip', when: 'Fri, Nov 13th' } } });
  expect([first, ...rest].some((e) => hasEmpty(e.props))).toBe(false);
});

test('next up: the day to scale, a countdown when it is close, and the money left if it fits', () => {
  const list = nextUpEntries(state(), now, '$437 left');
  expect(list[0].props).toMatchObject({ headline: 'Gym at 6:00', short: 'Gym at 6:00 · $437 left', at: new Date(2026, 10, 4, 18, 0).getTime() });
  expect(list[0].props.parts).toEqual([{ length: 300, past: 1 }, { length: 360, past: 0 }, { length: 180, past: 0 }, { length: 120, past: 0 }]);
  expect(list[1]).toMatchObject({ date: new Date(2026, 10, 4, 13, 0), props: { parts: [{}, { past: 0.17 }, {}, {}] } });
  expect(list.length).toBeLessThanOrEqual(40);
  const s = state();
  s.plans = { a: plan('a', '2026-11-04', { title: 'Dinner with everyone from work', when: { kind: 'at', time: 17 * 60 } }) };
  expect(nextUpEntries(s, now, '$437 left')[0].props.short).toBe('Dinner with everyone from work at 5:00');
  expect(list.some((e) => hasEmpty(e.props))).toBe(false);
});
