// Writing plans to the iPhone calendar: one event per plan, whatever order things happen in.
import { newDraft, deletePlan, savePlan } from '../domain/plans';
import { createTestDb } from '../test/sqliteDb';
import { pushPlan } from './calendarSync';
import { createStore } from './store';

const mockPhone = { events: new Map<string, string>(), made: 0 };
jest.mock('./phoneCalendar', () => ({
  permission: async () => 'granted',
  ensureCentralized: async () => 'cal',
  upsertEvent: async (_cal: string, id: string | undefined, e: { title: string }) => {
    await new Promise((r) => setTimeout(r, 5));
    const key = id && mockPhone.events.has(id) ? id : `ev-${++mockPhone.made}`;
    mockPhone.events.set(key, e.title);
    return key;
  },
  removeEvent: async (id: string) => void mockPhone.events.delete(id),
}));

const now = new Date(2026, 10, 4, 12, 0);
const draft = { ...newDraft('2026-11-06', 'Dinner'), when: { kind: 'at' as const, time: 1140 }, addToCalendar: true };
beforeEach(() => mockPhone.events.clear());

async function withPlan() {
  const store = await createStore(createTestDb());
  let id = '';
  store.update((s) => {
    const saved = savePlan(s, draft, now);
    id = saved.id;
    return saved.state;
  });
  return { store, id };
}

test('two quick saves make one event, with the later name', async () => {
  const { store, id } = await withPlan();
  const first = pushPlan(store, id);
  store.update((s) => savePlan(s, { ...draft, title: 'Dinner out' }, now, id).state);
  await Promise.all([first, pushPlan(store, id)]);
  expect([...mockPhone.events.values()]).toEqual(['Dinner out']);
  expect(mockPhone.events.has(store.getState().plans[id].calendarEventId!)).toBe(true);
});

test('a plan deleted while its event is being made leaves nothing behind', async () => {
  const { store, id } = await withPlan();
  const pushing = pushPlan(store, id);
  await new Promise((r) => setTimeout(r, 2));
  store.update((s) => deletePlan(s, id));
  await pushing;
  expect(mockPhone.events.size).toBe(0);
});
