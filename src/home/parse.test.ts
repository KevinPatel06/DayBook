import { emptyState } from '../domain/template';
import { type AddContext, type AddItem, nextKind, parseItem, splitText } from './parse';

// A Friday.
const today = '2026-12-25';
const ctx: AddContext = {
  today,
  budgetOpen: true,
  categories: [{ id: 1, name: 'Dining' }, { id: 2, name: 'Gas' }, { id: 3, name: 'Groceries' }],
  history: [],
  planCategories: emptyState().settings.planCategories,
};
const item = (raw: string, over: Partial<AddContext> = {}) => parseItem(raw, { ...ctx, ...over });
const brief = (i: AddItem) => [i.kind, i.title, i.detail];

test('the four kinds from the mockup', () => {
  expect(splitText('coffee 5, gas 50 yesterday, dinner with Sam fri 7:30, call the dentist').map((r) => brief(item(r)))).toEqual([
    ['expense', 'Coffee', '$5.00 · Today · Dining'],
    ['expense', 'Gas', '$50.00 · Yesterday · Gas'],
    ['plan', 'Dinner with Sam', 'Today · 7:30 PM'],
    ['task', 'Call the dentist', 'Priorities · Soon'],
  ]);
});

test('"and" splits only when both sides stand alone', () => {
  expect(splitText('coffee 5 and gas 50')).toEqual(['coffee 5', 'gas 50']);
  expect(splitText('dinner with Sam and Alex sat 7')).toEqual(['dinner with Sam and Alex sat 7']);
  expect(splitText('mac and cheese 12')).toEqual(['mac and cheese 12']);
  expect(splitText('call mom and pay rent')).toEqual(['call mom', 'pay rent']);
  expect(splitText('laptop 1,200; milk 4\n\n , ')).toEqual(['laptop 1,200', 'milk 4']);
  expect(item('mac and cheese 12')).toMatchObject({ kind: 'expense', title: 'Mac and cheese', expense: { amount: 12 } });
});

test.each([
  ['movie sat 8', 'Tomorrow · 8:00 PM'],
  ['gym mon 9', 'Mon, Dec 28th · 9:00 AM'],
  ['breakfast sun 7:30', 'Sun, Dec 27th · 7:30 AM'],
  ['lunch tomorrow', 'Tomorrow · Afternoon'],
  ['dinner tonight', 'Today · Evening'],
  ['dentist jan 5 at 3pm', 'Tue, Jan 5th · 3:00 PM'],
  ['haircut next fri 12', 'Fri, Jan 1st · 12:00 PM'],
  ['party in 2 weeks', 'Fri, Jan 8th · Evening'],
  ['meeting mon 14:15', 'Mon, Dec 28th · 2:15 PM'],
  ['brunch sun 12:30', 'Sun, Dec 27th · 12:30 PM'],
])('"%s" is a plan: %s', (raw, detail) => {
  expect(item(raw)).toMatchObject({ kind: 'plan', detail, problem: null });
});

test.each([
  ['$20 lunch fri', 20, '2026-12-25'],
  ['gas thu 50', 50, '2026-12-24'],
  ['groceries 84.20', 84.2, today],
  ['coffee today 5', 5, today],
  ['uber last sat 18', 18, '2026-12-19'],
  ['rent 1,450', 1450, today],
])('"%s" is an expense', (raw, amount, date) => {
  expect(item(raw)).toMatchObject({ kind: 'expense', problem: null, expense: { amount, date } });
});

// A Monday, with January days away.
test.each([
  ['concert 80 jan 15', 'Concert', '$80.00 · Jan 15th, 2027', '2027-01-15'],
  ['concert 80 1/15', 'Concert', '$80.00 · Jan 15th, 2027', '2027-01-15'],
  ['concert 80 tomorrow', 'Concert', '$80.00 · Tomorrow', '2026-12-29'],
  ['concert $80 next friday', 'Concert', '$80.00 · Jan 8th, 2027', '2027-01-08'],
  ['concert 80 next month', 'Concert', '$80.00 · Jan 1st, 2027', '2027-01-01'],
  ['concert $80 in 3 weeks', 'Concert', '$80.00 · Jan 18th, 2027', '2027-01-18'],
  ['gift 20 dec 30', 'Gift', '$20.00 · Wed, Dec 30th', '2026-12-30'],
  ['taxi 5 dec 25', 'Taxi', '$5.00 · Fri, Dec 25th', '2026-12-25'],
  ['market 12', 'Market', '$12.00 · Today', '2026-12-28'],
])('"%s" is an expense on the right day', (raw, title, detail, date) => {
  expect(item(raw, { today: '2026-12-28' })).toMatchObject({ kind: 'expense', title, detail, problem: null, expense: { date } });
});

test('the number after a day still to come is an hour', () => {
  expect(item('dinner jan 8 7', { today: '2026-12-28' })).toMatchObject({ kind: 'plan', title: 'Dinner', detail: 'Fri, Jan 8th · 7:00 PM' });
  expect(item('dentist apr 10 3', { today: '2026-12-28' })).toMatchObject({ kind: 'task', title: 'Dentist', detail: 'Priorities · due Apr 10th, 2027' });
});

test('tasks keep their day as a due date, and notes lose their prefix', () => {
  expect(item('pay rent tomorrow')).toMatchObject({ kind: 'task', title: 'Pay rent', due: '2026-12-26', detail: 'Priorities · due Tomorrow' });
  expect(brief(item('idea: a map of cafes'))).toEqual(['note', 'A map of cafes', 'Notes to sort']);
});

test('a plan past the planner’s 8 weeks becomes a task due that day', () => {
  expect(item('concert apr 10')).toMatchObject({ kind: 'task', title: 'Concert', due: '2027-04-10' });
  expect(parseItem('concert apr 10', ctx, 'plan')).toMatchObject({ problem: 'Plans go up to 8 weeks ahead' });
});

test('changing the kind re-reads the text, and says what is missing', () => {
  expect(parseItem('call the dentist', ctx, 'expense')).toMatchObject({ kind: 'expense', problem: 'Add an amount' });
  expect(parseItem('dinner fri 7', ctx, 'expense')).toMatchObject({ problem: null, expense: { amount: 7 } });
  expect(parseItem('call the dentist', ctx, 'plan')).toMatchObject({ detail: 'Today · Evening', problem: null });
  expect(item('coffee 5', { budgetOpen: false }).problem).toBe("The budget couldn't open");
  expect(['expense', 'plan', 'task', 'note'].map((k) => nextKind(k as never))).toEqual(['plan', 'task', 'note', 'expense']);
});

test('odd text never throws and always has a title', () => {
  for (const raw of ['5', '$', 'fri', '7:30', 'feb 31', 'at 9', '!!!', '99:99', 'and', '🍕 12', 'tomorrow', '0', '-5']) {
    const i = item(raw);
    expect(i.title.length).toBeGreaterThan(0);
    expect(i.detail.length).toBeGreaterThan(0);
  }
});

test("a plan takes the owner's category when it's named, and the longest name wins", () => {
  const own = (id: string, name: string) => ({ id, name, color: 'teal' as const, remind: [] });
  const planCategories = [own('c1', 'Game'), own('c2', 'Game night'), own('c3', 'Climbing'), ...ctx.planCategories];
  const kind = (raw: string) => item(raw, { planCategories }).plan.kind;
  expect(kind('climbing thu 7')).toBe('c3');
  expect(kind('game night sat 8')).toBe('c2');
  expect(kind('gameplay sat 8')).toBe('other');
  expect(kind('dinner with Sam fri 7')).toBe('dinner');
});

test('the usual words need their category: without Hangout, a movie is just a plan', () => {
  expect(item('movie sat 8').plan.kind).toBe('hangout');
  expect(item('movie sat 8', { planCategories: ctx.planCategories.filter((c) => c.id !== 'hangout') }).plan.kind).toBe('other');
});
