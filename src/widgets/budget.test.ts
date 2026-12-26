import type { BudgetMonthView, Expense, RecurringExpense, SavingsGoal, SpendLineView } from '../../budget/shared/types';
import type { MoneyData } from '../budget/widgetData';
import { bills, envelopes, savings, spendingCalendar } from './budget';

const now = new Date(2026, 11, 13, 15, 0); // Sun Dec 13
const hasEmpty = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'object' && Object.values(v).some(hasEmpty));
const spent = (date: string, amount: number, more: Partial<Expense> = {}): Expense => ({ id: 0, description: 'x', amount, date, category_id: 1, note: null, debt_id: null, fund_id: null, recurring_id: null, created_at: '', ...more });
const line = (id: number, name: string, amount: number, used: number): SpendLineView => ({ category_id: id, name, emoji: null, color: '#FF8A4C', kind: 'want', amount, spent: used, left: amount - used });
const bill = (description: string, amount: number, anchor: string): RecurringExpense => ({ id: 1, description, amount, category_id: null, debt_id: null, frequency: 'monthly', anchor_date: anchor, last_generated: null, archived: 0, created_at: '', interval_count: 1, emoji: null });
const fund = (name: string, current: number, target: number): SavingsGoal => ({ id: 1, name, target_amount: target, target_date: null, color: '#000000', archived: 0, archived_at: null, created_at: '', emoji: null, current_amount: current });
const data = (more: Partial<MoneyData> = {}): MoneyData => ({
  month: { month: '2026-12', daysInMonth: 31, daysLeft: 19, paydays: [], planned: { spend: 620 }, lines: { spend: [line(1, 'Fun', 100, 15), line(2, 'Eating out', 120, 82), line(3, 'Gas', 60, 72)] } } as unknown as BudgetMonthView,
  expenses: [], bills: [], funds: [], pay: { from: '2026-12-22', every: 'biweekly' }, ...more,
});

test('spending calendar: finished days with nothing spent, and nothing counted before the first expense', () => {
  const expenses = [spent('2026-12-12', 5), spent('2026-12-11', 25), spent('2026-12-10', 60), spent('2026-12-09', 900, { recurring_id: 4 }), spent('2026-12-05', 20)];
  const list = spendingCalendar(data({ expenses }), now);
  // Dec 1st is a Tuesday, so one blank first.
  expect(list[0].props.cells.map((c) => c.look[0]).join('')).toBe('b' + 'aaaa' + 'm' + 'nnnn' + 'hml' + 'a'.repeat(19));
  expect(list[0].props).toMatchObject({ ready: true, free: 4, spent: '$110' });
  expect(list[0].props.cells.findIndex((c) => c.today)).toBe(13);
  expect(list[1].props).toMatchObject({ free: 5 });
  expect(spendingCalendar(data({ expenses }), new Date(2026, 11, 30)).at(-1)!.props).toMatchObject({ spent: '$0', cells: expect.any(Array) });
  expect(list.some((e) => hasEmpty(e.props))).toBe(false);
});

test('envelopes: the most used first, dollars a day, and over budget', () => {
  const expenses = [spent('2026-12-01', 1, { category_id: 2 }), spent('2026-12-02', 1, { category_id: 2 }), spent('2026-12-03', 1, { category_id: 3 })];
  const list = envelopes(data({ expenses }), now);
  expect(list[0].props.items).toEqual([
    { name: 'Eating out', left: '$38', of: 'left of $120', perDay: '$2 a day', share: 0.317, color: '#FF8A4C' },
    { name: 'Gas', left: '$12', of: 'over $60', perDay: '', share: 0, color: '#FF8A4C' },
    { name: 'Fun', left: '$85', of: 'left of $100', perDay: '$4 a day', share: 0.85, color: '#FF8A4C' },
  ]);
  expect(envelopes(data(), new Date(2026, 11, 28)).at(-1)!.props).toEqual({ ready: false, note: 'New month: open DayBook to start it', items: [] });
  expect(envelopes(null, now)[0].props.ready).toBe(false);
});

test('bills: only what is due before payday, to scale, with labels where they fit', () => {
  const list = bills(data({ bills: [bill('Phone', 45, '2026-01-15'), bill('Car', 92, '2026-01-18'), bill('Water', 20, '2026-01-19'), bill('Rent', 900, '2026-01-23')] }), now);
  const p = list[0].props;
  expect(p).toMatchObject({ days: 9, payday: 'Tue, Dec 22nd', total: '$157', count: 3, next: [{ amount: '$45', name: 'Phone', when: 'Tue' }, { amount: '$92', name: 'Car', when: 'Fri' }] });
  expect(p.line).toHaveLength(12);
  expect(p.line.map((d) => d.kind[0]).join('')).toBe('tdbddbbddpdd');
  // Water, the day after Car, is drawn without words: there's no room.
  expect(p.line.map((d) => d.under).filter(Boolean)).toEqual(['Phone', 'Car', 'Tue, Dec 22nd']);
  expect(list.some((e) => hasEmpty(e.props))).toBe(false);
});

test('bills: payday today, one already confirmed, and none set', () => {
  const onDay = new Date(2026, 11, 22, 9);
  expect(bills(data(), onDay)[0].props).toMatchObject({ days: 0, count: 0, total: '$0' });
  const month = { ...data().month, paydays: [{ date: '2026-12-22', kind: 'regular', expected: 0, paycheck: { id: 1, amount: 1 }, snoozed: false }] } as BudgetMonthView;
  expect(bills(data({ month }), onDay)[0].props.days).toBe(14);
  expect(bills(data({ pay: null, bills: [bill('Phone', 45, '2026-01-15')] }), now)[0].props).toMatchObject({ days: -1, payday: '', total: '$45', line: { length: 14 } });
});

test('savings: a coin for every tenth, the nearest to done first', () => {
  const [{ props }] = savings(data({ funds: [fund('Trip', 1240, 2000), fund('Laptop', 5, 1200), fund('Done', 300, 300), fund('Loose', 50, 0)] }), now);
  expect(props.funds).toEqual([
    { name: 'Trip', amount: '$1,240', of: 'of $2,000', toGo: '$760 to go', coins: 6 },
    { name: 'Laptop', amount: '$5', of: 'of $1,200', toGo: '$1,195 to go', coins: 1 },
    { name: 'Loose', amount: '$50', of: '', toGo: '', coins: -1 },
    { name: 'Done', amount: '$300', of: 'of $300', toGo: 'All there', coins: 10 },
  ]);
});
