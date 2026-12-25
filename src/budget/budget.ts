// The budget as the rest of DayBook sees it: one place to ask, and a signal when its numbers change.
import { REPO_API } from '../../budget/core/apiMap';
import { setDb } from '../../budget/core/db';
import { runMigrations } from '../../budget/core/migrations';
import { type SyncSqlite, wrapSqlite } from './sqlite';

export interface Budget {
  /** Runs one of budget/core/apiMap.ts's channels. Throws if there is no such channel. */
  call(channel: string, args: unknown[]): unknown;
  has(channel: string): boolean;
  /** Goes up whenever a call changed something. */
  version(): number;
  subscribe(listener: () => void): () => void;
  /** After a restore: bring the data up to date and tell everyone. */
  reloaded(): void;
}

export const NEWEST_BUDGET_VERSION = 14;

export function createBudget(raw: SyncSqlite): Budget {
  const db = wrapSqlite(raw);
  raw.execSync('PRAGMA foreign_keys = ON');
  setDb(db);
  runMigrations(db);

  const channels = new Map(REPO_API.map((e) => [e.channel, e]));
  const listeners = new Set<() => void>();
  let version = 0;
  const changed = () => {
    version++;
    listeners.forEach((l) => l());
  };
  const totalChanges = () => raw.getFirstSync<{ n: number }>('SELECT total_changes() AS n', [])?.n ?? 0;

  return {
    has: (channel) => channels.has(channel),
    call(channel, args) {
      const entry = channels.get(channel);
      if (!entry) throw new Error(`Unknown budget call: ${channel}`);
      if (!entry.mutates) return entry.fn(...args);
      const before = totalChanges();
      try {
        return entry.fn(...args);
      } finally {
        if (totalChanges() !== before) changed();
      }
    },
    version: () => version,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    reloaded() {
      runMigrations(db);
      changed();
    },
  };
}

/**
 * Checks a restored copy before it replaces anything, and brings an older one up to date.
 * Returns what's wrong with it, or null when it's good.
 */
export function checkBudgetCopy(copy: SyncSqlite): string | null {
  const notOurs = "That file isn't a budget backup.";
  try {
    const health = copy.getFirstSync<{ quick_check: string }>('PRAGMA quick_check', []);
    if (health?.quick_check !== 'ok') return 'That backup is damaged.';
    const tables = copy.getAllSync<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'", []).map((t) => t.name);
    if (!['_migrations', 'settings', 'paychecks', 'savings_goals'].every((t) => tables.includes(t))) return notOurs;
    const newest = copy.getFirstSync<{ v: number }>('SELECT MAX(version) AS v FROM _migrations', [])?.v ?? 0;
    if (newest > NEWEST_BUDGET_VERSION) return 'That backup is from a newer version of the app.';
    // The same setting the app upgrades its own data under.
    copy.execSync('PRAGMA foreign_keys = ON');
    runMigrations(wrapSqlite(copy));
    return null;
  } catch {
    return notOurs;
  }
}

/**
 * The desktop app saves in SQLite's "WAL" mode, which can't be opened from memory.
 * Two bytes in the file's header say so; setting them back to 1 makes it an ordinary file.
 */
export function plainSqliteBytes(bytes: Uint8Array): Uint8Array {
  const magic = 'SQLite format 3\0';
  const isSqlite = bytes.length >= 100 && [...magic].every((c, i) => bytes[i] === c.charCodeAt(0));
  if (!isSqlite) throw new Error("That file isn't a budget backup.");
  const copy = bytes.slice();
  copy[18] = 1;
  copy[19] = 1;
  return copy;
}
