import { nextUp, nextUpMoments } from './next';
import { newDraft, savePlan } from './plans';
import { emptyState } from './template';
import type { AppState, When } from './types';

const at = (h: number, m = 0) => new Date(2026, 10, 4, h, m); // Wed Nov 4
const plan = (s: AppState, date: string, title: string, when: When) => savePlan(s, { ...newDraft(date, title), when }, at(6)).state;
/** Gym every day at 6:00 PM in the routine. */
function withGym(s: AppState): AppState {
  const days = s.template.days.map((d) => ({ ...d, items: [{ id: 'gym', block: 'evening' as const, title: 'Gym', time: 18 * 60 }] }));
  return { ...s, template: { days } };
}

test('the next thing with a time today, counting down', () => {
  const s = withGym(emptyState());
  expect(nextUp(s, at(16))).toMatchObject({ headline: 'Gym at 6:00', line: 'Tonight, in 2 hours', still: 'Tonight, 6:00 PM', date: '2026-11-04' });
  expect(nextUp(s, at(17, 35)).line).toBe('Tonight, in 25 min');
  expect(nextUp(plan(s, '2026-11-04', 'Haircut', { kind: 'at', time: 15 * 60 }), at(13, 50))).toMatchObject({ headline: 'Haircut at 3:00', line: 'This afternoon, in 1 hour' });
});

test('once it starts, the next one takes over: tomorrow, or a plan further out', () => {
  expect(nextUp(withGym(emptyState()), at(18))).toMatchObject({ headline: 'Gym at 6:00', line: 'Tomorrow' });
  const s = plan(emptyState(), '2026-11-07', 'Lake trip', { kind: 'at', time: 10 * 60 });
  expect(nextUp(s, at(18))).toMatchObject({ headline: 'Lake trip at 10:00', line: 'Saturday, in 3 days', still: 'Saturday, 10:00 AM' });
});

test('a plan with only a part of the day shows without a time', () => {
  const s = plan(emptyState(), '2026-11-04', 'Dinner with Sam', { kind: 'block', block: 'evening' });
  expect(nextUp(s, at(14))).toMatchObject({ headline: 'Dinner with Sam', line: 'Tonight' });
  expect(nextUp(s, at(19))).toMatchObject({ headline: 'Dinner with Sam', line: 'Tonight' });
});

test('ticked routine is done with, and an empty week says so', () => {
  const s = withGym(emptyState());
  const today = { date: '2026-11-04', blocks: s.template.days[2].blocks, items: s.template.days[2].items.map(({ backup: _b, ...i }) => i), plans: [], ticks: { gym: at(12).toISOString() } };
  expect(nextUp({ ...s, days: { '2026-11-04': today } }, at(16)).line).toBe('Tomorrow');
  expect(nextUp(emptyState(), at(16))).toEqual({ headline: 'All clear', line: 'Nothing planned this week', still: 'Nothing planned this week', date: null });
});

test('a widget gets a moment for each change over two days', () => {
  const moments = nextUpMoments(withGym(emptyState()), at(16));
  expect(moments[0]).toEqual(at(16));
  expect(moments).toContainEqual(at(18));
  expect(moments).toContainEqual(new Date(2026, 10, 5));
  expect([...moments].sort((a, b) => a.getTime() - b.getTime())).toEqual(moments);
});
