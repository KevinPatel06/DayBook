import { MAX_PLAN_REMINDERS, nextReminderLine, planReminders } from './planReminders';
import { newDraft, savePlan, type PlanDraft } from './plans';
import { emptyState } from './template';
import type { AppState, ImportedEvent, PlanCategory } from './types';

const now = new Date(2026, 10, 4, 12, 0); // Wed Nov 4, noon
const add = (s: AppState, date: string, title: string, over: Partial<PlanDraft> = {}) =>
  savePlan(s, { ...newDraft(date, title), when: { kind: 'at', time: 19 * 60 }, kind: 'hangout', ...over }, now);
const remind = (s: AppState, id: string, days: number[]): AppState => ({
  ...s,
  settings: { ...s.settings, planCategories: s.settings.planCategories.map((c: PlanCategory) => (c.id === id ? { ...c, remind: days } : c)) },
});
const brief = (s: AppState) => planReminders(s, now).map((r) => [r.at.toLocaleString('sv').slice(0, 16), r.title, r.body]);
const event = (date: string, title: string, over: Partial<ImportedEvent> = {}): ImportedEvent => ({
  key: `${title}|${date}|${over.calendarId ?? 'c'}`, eventId: title, calendarId: 'c', title, start: `${date}T00:00:00`, end: `${date}T23:59:00`, allDay: true, date, ...over,
});

test('each category reminds by its own days ahead', () => {
  let s = remind(remind(emptyState(), 'hangout', [7, 1]), 'dinner', [2]);
  s = add(s, '2026-11-14', 'Lake trip').state;
  s = add(s, '2026-11-10', 'Dinner with Sam', { kind: 'dinner' }).state;
  s = add(s, '2026-11-12', 'Lunch with Alex', { kind: 'lunch' }).state; // lunches: no reminder
  expect(brief(s)).toEqual([
    ['2026-11-07 09:00', 'In 1 week: Lake trip', 'Sat, Nov 14th · 7:00 PM'],
    ['2026-11-08 09:00', 'In 2 days: Dinner with Sam', 'Tue, Nov 10th · 7:00 PM'],
    ['2026-11-13 09:00', 'Tomorrow: Lake trip', 'Sat, Nov 14th · 7:00 PM'],
  ]);
});

test('moments that have passed are left out, and the time of day can change', () => {
  const s = add(remind(emptyState(), 'hangout', [1, 0]), '2026-11-05', 'Movie').state;
  expect(brief(s)).toEqual([['2026-11-05 09:00', 'Today: Movie', 'Thu, Nov 5th · 7:00 PM']]);
  const evening = { ...s, settings: { ...s.settings, planRemindAt: 18 * 60 + 30 } };
  expect(brief(evening).map((r) => r[0])).toEqual(['2026-11-04 18:30', '2026-11-05 18:30']);
});

test('no reminder once the plan has started that day', () => {
  const s = add(remind(emptyState(), 'hangout', [0]), '2026-11-06', 'Breakfast', { when: { kind: 'at', time: 8 * 60 } }).state;
  expect(brief(s)).toEqual([]);
});

test("the iPhone calendar's own alert isn't repeated", () => {
  const made = add(remind(emptyState(), 'hangout', [1, 0]), '2026-11-14', 'Lake trip', { alert: 'dayOf' });
  expect(brief(made.state)).toHaveLength(2); // not on the calendar yet
  const linked = { ...made.state, plans: { [made.id]: { ...made.state.plans[made.id], calendarEventId: 'e1' } } };
  expect(brief(linked).map((r) => r[1])).toEqual(['Tomorrow: Lake trip']);
});

test('plans of a deleted category remind like Other', () => {
  const s = add(remind(emptyState(), 'other', [3]), '2026-11-14', 'Lake trip', { kind: 'gone' }).state;
  expect(brief(s).map((r) => r[1])).toEqual(['In 3 days: Lake trip']);
});

test('birthdays from the iPhone calendar have their own days, once each', () => {
  const s0 = emptyState();
  const events = [event('2026-11-20', "Sam's Birthday"), event('2026-11-20', "Sam's Birthday", { calendarId: 'd' }), event('2026-11-21', 'Work party'), event('2026-11-22', "Kim's Birthday", { calendarId: 'off' })];
  const s: AppState = { ...s0, calendar: { ...s0.calendar, imported: true, events, offCalendars: ['off'] } };
  expect(brief(s)).toEqual([['2026-11-13 09:00', "In 1 week: Sam's Birthday", 'Fri, Nov 20th']]);
});

test('switched off means none, and there is a limit', () => {
  let s = remind(emptyState(), 'hangout', [3, 2, 1]);
  for (let i = 10; i < 30; i++) s = add(s, `2026-11-${i}`, `Plan ${i}`).state;
  const all = planReminders(s, now);
  expect(all).toHaveLength(MAX_PLAN_REMINDERS);
  expect(new Set(all.map((r) => r.id)).size).toBe(all.length);
  expect(nextReminderLine(all, now)).toBe('Next: Sat, Nov 7th, 9:00 AM');
  expect(planReminders({ ...s, settings: { ...s.settings, planReminders: false } }, now)).toEqual([]);
});
