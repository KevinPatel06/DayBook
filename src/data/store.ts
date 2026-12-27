// The app's single source of truth: AppState in memory, saved to SQLite change by change.
import type { AppState } from '../domain/types';
import { type Db, migrate } from './db';
import { type RecordRow, diffRecords, fromRecords, toRecords } from './records';

export interface Store {
  getState(): AppState;
  subscribe(listener: () => void): () => void;
  /** Apply a pure change. Updates memory and listeners right away; the write is queued. */
  update(fn: (s: AppState) => AppState): void;
  /** Replace everything (restore). Rejects if the write fails. */
  replace(next: AppState): Promise<void>;
  /** Writes down anything that couldn't be saved before, and resolves when every queued write has finished. */
  flush(): Promise<void>;
}

const INSERT = 'INSERT OR REPLACE INTO records (kind, id, date, data) VALUES (?, ?, ?, ?)';
const DELETE = 'DELETE FROM records WHERE kind = ? AND id = ?';

export async function createStore(
  db: Db,
  onError: (e: unknown) => void = (e) => console.warn('Saving failed', e),
): Promise<Store> {
  await migrate(db);
  let state = fromRecords(await db.getAllAsync<RecordRow>('SELECT kind, id, date, data FROM records'));
  const listeners = new Set<() => void>();
  // One queue, so writes land in the order the changes were made.
  let queue: Promise<void> = Promise.resolve();

  const enqueue = (job: () => Promise<void>): Promise<void> => {
    const run = queue.then(job);
    queue = run.catch(onError);
    return run;
  };
  // Changed since they were last written. A write that fails leaves them here, for the next one to try again.
  const unsaved = new Map<string, { kind: string; id: string; row?: RecordRow }>();
  const write = async (): Promise<void> => {
    const batch = [...unsaved];
    if (batch.length === 0) return;
    await db.withTransactionAsync(async () => {
      for (const [, w] of batch) {
        if (w.row) await insert(w.row);
        else await db.runAsync(DELETE, w.kind, w.id);
      }
    });
    for (const [key, w] of batch) if (unsaved.get(key) === w) unsaved.delete(key);
  };
  const insert = (r: RecordRow) => db.runAsync(INSERT, r.kind, r.id, r.date, r.data);
  const notify = () => listeners.forEach((l) => l());

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    update(fn) {
      const next = fn(state);
      if (next === state) return;
      const { put, del } = diffRecords(state, next);
      state = next;
      notify();
      if (put.length === 0 && del.length === 0) return;
      for (const row of put) unsaved.set(`${row.kind}:${row.id}`, { kind: row.kind, id: row.id, row });
      for (const d of del) unsaved.set(`${d.kind}:${d.id}`, d);
      enqueue(write).catch(() => {}); // already reported through onError
    },
    replace(next) {
      const before = state;
      state = next;
      notify();
      const rows = toRecords(next);
      const older = [...unsaved];
      return enqueue(async () => {
        try {
          await db.withTransactionAsync(async () => {
            await db.runAsync('DELETE FROM records');
            for (const r of rows) await insert(r);
          });
        } catch (e) {
          // What's stored is still the old data, so show that rather than pretend.
          if (state === next) {
            state = before;
            notify();
          }
          throw e;
        }
        // Changes from before the restore are gone with it; ones made since are written after this.
        for (const [key, w] of older) if (unsaved.get(key) === w) unsaved.delete(key);
      });
    },
    flush: () => {
      if (unsaved.size) enqueue(write).catch(() => {});
      return queue;
    },
  };
}
