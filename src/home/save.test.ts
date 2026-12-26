import { createStore } from '../data/store';
import { emptyState } from '../domain/template';
import { createTestDb } from '../test/sqliteDb';
import { type AddContext, parseItem } from './parse';
import { saveItems } from './save';

const now = new Date(2026, 11, 25, 15, 0);
const ctx: AddContext = { today: '2026-12-25', budgetOpen: true, categories: [], history: [], planCategories: emptyState().settings.planCategories };
const items = (...raws: string[]) => raws.map((r) => parseItem(r, ctx));
const fakeBudget = (call = jest.fn()) => ({ call, has: () => true, version: () => 0, subscribe: () => () => {}, reloaded: () => {} });

test('each kind lands where it belongs', async () => {
  const store = await createStore(createTestDb());
  const budget = fakeBudget();
  const done = saveItems(items('coffee 5', 'dinner with Sam sat 7:30', 'pay rent mon', 'idea: cafes'), store, budget, now);
  const s = store.getState();
  expect(done).toMatchObject({ saved: 4, left: [] });
  expect(budget.call).toHaveBeenCalledWith('expenses:create', [{ description: 'Coffee', amount: 5, date: '2026-12-25', category_id: null }]);
  expect(s.plans[done.planIds[0]]).toMatchObject({ title: 'Dinner with Sam', date: '2026-12-26', kind: 'dinner', when: { kind: 'at', time: 1170 } });
  expect(Object.values(s.tasks)).toMatchObject([{ title: 'Pay rent', due: '2026-12-28', urgency: 'soon' }]);
  expect(Object.values(s.notes)).toMatchObject([{ text: 'Cafes' }]);
});

test('what can’t be saved stays in the box', async () => {
  const store = await createStore(createTestDb());
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const failing = fakeBudget(jest.fn(() => { throw new Error('disk full'); }));
  const list = [...items('coffee 5', 'buy milk'), parseItem('call mom', ctx, 'expense')];
  expect(saveItems(list, store, failing, now)).toEqual({ saved: 1, left: ['coffee 5', 'call mom'], planIds: [] });
  expect(saveItems(items('coffee 5'), store, null, now).left).toEqual(['coffee 5']);
  warn.mockRestore();
});
