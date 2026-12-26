import { DatabaseSync } from 'node:sqlite';

import { runMigrations } from '../../budget/core/migrations';
import * as repo from '../../budget/core/repo';
import { IPC } from '../../budget/shared/ipc';
import { answerPage, pageCall } from './bridge';
import { type Budget, NEWEST_BUDGET_VERSION, checkBudgetCopy, createBudget, plainSqliteBytes } from './budget';
import type { SqlValue, SyncSqlite } from './sqlite';
import { wrapSqlite } from './sqlite';
import { NO_BUDGET, budgetSummary, moneyFacts } from './summary';

function nodeSqlite(): SyncSqlite {
  const db = new DatabaseSync(':memory:');
  return {
    execSync: (sql) => db.exec(sql),
    runSync(sql, params) {
      const r = db.prepare(sql).run(...params);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    getFirstSync: <T,>(sql: string, params: SqlValue[]) => (db.prepare(sql).get(...params) ?? null) as T | null,
    getAllSync: <T,>(sql: string, params: SqlValue[]) => db.prepare(sql).all(...params) as T[],
  };
}

/** Runs the script the app would inject, as the page would, and returns what the page got. */
function onPage(script: string): { fn: string; payload: any } {
  const got: { fn: string; payload: any }[] = [];
  const window = { __daybook: { reply: (payload: any) => got.push({ fn: 'reply', payload }), event: (payload: any) => got.push({ fn: 'event', payload }) } };
  new Function('window', script)(window);
  return got[0];
}

let budget: Budget;
let raw: SyncSqlite;
beforeEach(() => {
  raw = nodeSqlite();
  budget = createBudget(raw);
});

test('an expense saved through the budget reads back, and says the numbers changed', () => {
  let heard = 0;
  budget.subscribe(() => heard++);
  const before = budget.version();
  budget.call(IPC.CREATE_EXPENSE, [{ description: 'Coffee', amount: 5, date: '2026-12-25', category_id: null }]);
  expect(budget.call(IPC.LIST_EXPENSES, [])).toMatchObject([{ description: 'Coffee', amount: 5, date: '2026-12-25' }]);
  expect(budget.version()).toBe(before + 1);
  expect(heard).toBe(1);
});

test('reading changes nothing', () => {
  budget.call(IPC.LIST_EXPENSES, []);
  const before = budget.version();
  budget.call(IPC.LIST_EXPENSES, []);
  budget.call(IPC.GET_SETTINGS, []);
  expect(budget.version()).toBe(before);
});

test('a transaction that fails leaves nothing behind, and the next one still works', () => {
  const db = wrapSqlite(raw);
  const insert = "INSERT INTO settings (key, value) VALUES ('probe', '1')";
  expect(() =>
    db.transaction(() => {
      db.prepare(insert).run();
      throw new Error('stop');
    })(),
  ).toThrow('stop');
  expect(db.prepare("SELECT * FROM settings WHERE key = 'probe'").get()).toBeUndefined();
  db.transaction(() => db.transaction(() => db.prepare(insert).run())())();
  expect(db.prepare("SELECT value FROM settings WHERE key = 'probe'").get()).toMatchObject({ value: '1' });
});

test('the page asks and gets its answer', async () => {
  const sent: string[] = [];
  await answerPage(JSON.stringify({ id: 7, channel: IPC.GET_SETTINGS, args: [] }), budget, {}, (s) => sent.push(s));
  expect(onPage(sent[0])).toMatchObject({ fn: 'reply', payload: { id: 7, ok: true, value: { onboarded: false } } });
});

test('phone services answer their own channels, and messages without an id get no reply', async () => {
  const sent: string[] = [];
  const buzz = jest.fn();
  const services = { 'app:haptic': buzz, 'app:copy': async (t: string) => `copied ${t}` };
  await answerPage(JSON.stringify({ id: 0, channel: 'app:haptic', args: ['tap'] }), budget, services, (s) => sent.push(s));
  expect(buzz).toHaveBeenCalledWith('tap');
  expect(sent).toEqual([]);
  await answerPage(JSON.stringify({ id: 1, channel: 'app:copy', args: ['x'] }), budget, services, (s) => sent.push(s));
  expect(onPage(sent[0]).payload).toEqual({ id: 1, ok: true, value: 'copied x' });
});

test('an unknown call or a failing one comes back as an error, and junk is ignored', async () => {
  const sent: string[] = [];
  const send = (s: string) => sent.push(s);
  await answerPage(JSON.stringify({ id: 2, channel: 'constructor', args: [] }), budget, {}, send);
  expect(onPage(sent[0]).payload).toMatchObject({ id: 2, ok: false, error: 'Unknown budget call: constructor' });
  await answerPage(JSON.stringify({ id: 3, channel: 'x', args: [] }), budget, { x: () => { throw new Error('no'); } }, send);
  expect(onPage(sent[1]).payload).toEqual({ id: 3, ok: false, error: 'no' });
  for (const junk of ['', 'null', '{"id":"1"}', '[]']) await answerPage(junk, budget, {}, send);
  expect(sent).toHaveLength(2);
});

test('text in an answer can never break out of the script', () => {
  const nasty = { t: '"); window.hacked = 1; ("\\ </script> \u2028 \u2029 \n \'`${1}' };
  expect(onPage(pageCall('reply', nasty)).payload).toEqual(nasty);
});

test('a backup copy is checked before it replaces anything', () => {
  expect(checkBudgetCopy(raw)).toBeNull();
  expect(checkBudgetCopy(nodeSqlite())).toBe("That file isn't a budget backup.");
  raw.execSync("INSERT INTO _migrations (version, name) VALUES (99, 'future')");
  expect(checkBudgetCopy(raw)).toBe('That backup is from a newer version of the app.');
});

test('desktop backups are turned into ordinary files, and other files are refused', () => {
  const file = new Uint8Array(200);
  file.set([...'SQLite format 3\0'].map((c) => c.charCodeAt(0)));
  file[18] = file[19] = 2;
  const plain = plainSqliteBytes(file);
  expect([plain[18], plain[19]]).toEqual([1, 1]);
  expect(file[18]).toBe(2);
  expect(() => plainSqliteBytes(new Uint8Array(200))).toThrow("isn't a budget backup");
  expect(() => plainSqliteBytes(new Uint8Array(3))).toThrow("isn't a budget backup");
});

test("Home's gauge shows the share of the plan still left", () => {
  expect(budgetSummary()).toMatchObject({ ready: false, left: 0, needs: 'Set up' });
  repo.updateSettings({ onboarded: true });
  const month = repo.budgetMonth().month;
  const food = repo.listExpenseCategories()[0].id;
  repo.saveBudgetPlan(month, [{ kind: 'spend', ref_id: food, amount: 200 }], true);
  expect(budgetSummary()).toMatchObject({ ready: true, left: 1, amount: 200, needs: null });
  expect(budgetSummary().perDay * budgetSummary().daysLeft).toBeCloseTo(200);
  repo.createExpense({ description: 'A', amount: 50, date: `${month}-01`, category_id: food });
  expect(budgetSummary().left).toBeCloseTo(0.75);
  repo.createExpense({ description: 'B', amount: 500, date: `${month}-01`, category_id: food });
  expect(budgetSummary()).toMatchObject({ left: 0, amount: -350, perDay: 0 });
});

test('what the Money tile says', () => {
  const b = { ready: true, left: 0.5, amount: 1204.4, perDay: 23.9, daysLeft: 9, needs: null };
  expect(moneyFacts(b)).toEqual({ big: '$1,204', under: 'left to spend', extra: '$23 a day', short: '$1,204 left' });
  expect(moneyFacts({ ...b, amount: -35.2 })).toEqual({ big: '$35', under: 'over this month', extra: null, short: '$35 over' });
  expect(moneyFacts(NO_BUDGET).big).toBe('Set up');
});

test('only expenses the owner put in count as logged', () => {
  expect(repo.loggedOn('2026-12-25')).toBe(false);
  raw.execSync("INSERT INTO recurring_expenses (description, amount, frequency, anchor_date, archived) VALUES ('Rent', 900, 'monthly', '2026-12-25', 1)");
  repo.createExpense({ description: 'Rent', amount: 900, date: '2026-12-25', category_id: null }, 1);
  expect(repo.loggedOn('2026-12-25')).toBe(false);
  repo.createExpense({ description: 'Coffee', amount: 5, date: '2026-12-25', category_id: null });
  expect(repo.loggedOn('2026-12-25')).toBe(true);
});

test('the newest version a backup may have matches the budget’s own migrations', () => {
  expect(raw.getFirstSync('SELECT MAX(version) AS v FROM _migrations', [])).toMatchObject({ v: NEWEST_BUDGET_VERSION });
});

test.each([10, 11, 12, 13, 14])('a backup from budget version %i is brought up to date, keeping its rows', (version) => {
  const old = nodeSqlite();
  runMigrations(wrapSqlite(old), version);
  old.execSync("INSERT INTO expenses (description, amount, date) VALUES ('Coffee', 5, '2026-08-01')");
  old.execSync("INSERT INTO savings_goals (name, target_amount) VALUES ('Trip', 900)");
  expect(checkBudgetCopy(old)).toBeNull();
  expect(old.getFirstSync('SELECT MAX(version) AS v FROM _migrations', [])).toMatchObject({ v: NEWEST_BUDGET_VERSION });
  expect(old.getAllSync('SELECT description, amount, date FROM expenses', [])).toEqual([{ description: 'Coffee', amount: 5, date: '2026-08-01' }]);
  expect(old.getAllSync('SELECT name, target_amount FROM savings_goals', [])).toEqual([{ name: 'Trip', target_amount: 900 }]);
});
