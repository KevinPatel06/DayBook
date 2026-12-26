import type { Expense } from '../../budget/shared/types';
import { createStore } from '../data/store';
import { newDraft, savePlan } from '../domain/plans';
import { addTask, toggleTaskDone } from '../domain/tasks';
import { emptyState } from '../domain/template';
import type { AppState, When } from '../domain/types';
import { getDraft, setDraft } from '../home/draft';
import { createTestDb } from '../test/sqliteDb';
import { collectDone, collectSave, collectTaps } from './collect';
import { addProps, money, nextDays, planIcon, priorities, usualExpenses } from './data';
import { nextUpEntries } from './planner';

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => {} } }));

const now = new Date(2026, 11, 25, 15, 0); // Fri Dec 25
const plan = (s: AppState, date: string, title: string, when: When) => savePlan(s, { ...newDraft(date, title), when }, now).state;
const spent = (description: string, amount: number, date: string, more: Partial<Expense> = {}): Expense =>
  ({ id: 0, description, amount, date, category_id: 3, note: null, debt_id: null, fund_id: null, recurring_id: null, created_at: '', ...more });
/** The phone's widget storage refuses empty values, and the app would crash on one. */
const hasEmpty = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'object' && Object.values(v).some(hasEmpty));

test('usual expenses: logged twice or more lately, at the usual price', () => {
  const list = [
    spent('Coffee', 6, '2026-12-24'), spent('coffee', 5, '2026-12-23'), spent('Coffee ', 5, '2026-12-20'),
    spent('Lunch', 12.5, '2026-12-22', { category_id: null }), spent('Lunch', 12.5, '2026-12-19'),
    spent('Rent', 900, '2026-12-01', { recurring_id: 1 }), spent('Rent', 900, '2026-11-01', { recurring_id: 1 }),
    spent('Sofa', 400, '2026-12-02'), spent('Gas', 40, '2026-08-01'), spent('Gas', 40, '2026-08-09'),
  ];
  const usuals = usualExpenses(list, '2026-12-25');
  expect(usuals).toEqual([
    { id: 'coffee', label: 'Coffee $5', title: 'Coffee', amount: 5, category: 3 },
    { id: 'lunch', label: 'Lunch $12.50', title: 'Lunch', amount: 12.5, category: 0 },
  ]);
  expect(hasEmpty(addProps([], usuals))).toBe(false);
});

test('next 7 days starts at today and moves on at midnight', () => {
  const s = plan(plan(emptyState(), '2026-12-26', 'Dinner', { kind: 'at', time: 19 * 60 }), '2027-01-01', 'Brunch', { kind: 'block', block: 'morning' });
  const list = nextDays(s, now);
  expect(list).toHaveLength(7);
  expect(list[0].props.days.map((d) => d.name)).toEqual(['Today', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu']);
  expect(list[0].props.count).toBe(1); // Jan 1 is the eighth day
  expect(list[0].props.days[1].items[0]).toMatchObject({ title: 'Dinner' });
  expect(list[1].date).toEqual(new Date(2026, 11, 26));
  expect(list[1].props).toMatchObject({ count: 2, days: [{ name: 'Today', day: 26 }, {}, {}, {}, {}, {}, { day: 1 }] });
  for (const e of [...list, ...planIcon(s, now), ...nextUpEntries(s, now)]) expect(hasEmpty(e.props)).toBe(false);
  expect(planIcon(s, now)[1].props.cells.filter((c) => c.look === 'today').map((c) => c.day)).toEqual([26]);
});

test('money: more a day as the month runs out, then a new month', () => {
  const b = { ready: true, left: 0.4, amount: 70, perDay: 10, daysLeft: 7, needs: null };
  const list = money(b, now);
  expect(list.map((e) => e.props.extra)).toEqual(['$10 a day', '$11 a day', '$14 a day', '$17 a day', '$23 a day', '$35 a day', '$70 a day', '']);
  expect(list[7]).toMatchObject({ date: new Date(2027, 0, 1), props: { big: 'New month', ready: false } });
  expect(list.some((e) => hasEmpty(e.props))).toBe(false);
});

test('priorities leaves out Someday and what is done', () => {
  let s = addTask(emptyState(), { title: 'Call the dentist', urgency: 'now' }, now).state;
  s = addTask(s, { title: 'Learn piano', urgency: 'someday' }, now).state;
  const done = addTask(s, { title: 'Pay rent', urgency: 'now' }, now);
  s = toggleTaskDone(done.state, done.id, now);
  expect(priorities(s, now)).toMatchObject({ tasks: [{ title: 'Call the dentist', now: true, due: '' }], more: 0, done: [] });
});

test('Save all from the widget goes on the day it was tapped', async () => {
  const store = await createStore(createTestDb());
  const call = jest.fn((channel: string): unknown => (channel.endsWith(':create') ? {} : []));
  const budget = { call, has: () => true, version: () => 0, subscribe: () => () => {}, reloaded: () => {} };
  setDraft({ text: 'coffee 5, pay rent', picks: {} });
  collectSave(new Date(2026, 11, 24, 22, 0).getTime(), store, budget);
  expect(call).toHaveBeenCalledWith('expenses:create', [{ description: 'Coffee', amount: 5, date: '2026-12-24', category_id: null }]);
  expect(Object.values(store.getState().tasks)).toMatchObject([{ title: 'Pay rent' }]);
  expect(getDraft().text).toBe('');
});

test('one-tap expenses are saved once each; ones that fail wait', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const tap = (key: string, title: string, category: number) => ({ id: title, key, label: '', title, amount: 5, category, at: new Date(2026, 11, 24, 9).getTime() });
  const call = jest.fn((channel: string, args: any[]): unknown => {
    if (channel.endsWith(':create') && args[0].description === 'Bad') throw new Error('full');
    return channel.endsWith(':create') ? {} : [{ id: 3 }];
  });
  const budget = { call, has: () => true, version: () => 0, subscribe: () => () => {}, reloaded: () => {} };
  const left = collectTaps([tap('1', 'Coffee', 3), tap('2', 'Tea', 99), tap('3', 'Bad', 0)], budget);
  expect(left.map((t) => t.key)).toEqual(['3']);
  expect(call).toHaveBeenCalledWith('expenses:create', [{ description: 'Coffee', amount: 5, date: '2026-12-24', category_id: 3 }]);
  expect(call).toHaveBeenCalledWith('expenses:create', [expect.objectContaining({ description: 'Tea', category_id: null })]);
  expect(collectTaps(left, null)).toBe(left);
  warn.mockRestore();
});

test('a tick in the widget finishes the task, and never un-finishes one', async () => {
  const store = await createStore(createTestDb());
  store.update((s) => addTask(s, { title: 'Pay rent' }, now).state);
  const [id] = Object.keys(store.getState().tasks);
  collectDone([id, 'gone'], store, now);
  collectDone([id], store, now);
  expect(store.getState().tasks[id].doneAt).toBeTruthy();
});
