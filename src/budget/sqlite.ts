// The budget's data code (budget/core) runs here against real SQLite on the phone.
import type { DB, Stmt } from '../../budget/core/db';

export type SqlValue = string | number | null;

/** The part of expo-sqlite the budget uses. Tests supply a node:sqlite version. */
export interface SyncSqlite {
  execSync(sql: string): void;
  runSync(sql: string, params: SqlValue[]): { changes: number; lastInsertRowId: number };
  getFirstSync<T>(sql: string, params: SqlValue[]): T | null;
  getAllSync<T>(sql: string, params: SqlValue[]): T[];
}

const bind = (params: unknown[]): SqlValue[] =>
  params.map((p) => (p === undefined || p === null ? null : typeof p === 'boolean' ? Number(p) : (p as SqlValue)));

/** Puts expo-sqlite behind the small database surface budget/core expects. */
export function wrapSqlite(raw: SyncSqlite): DB {
  // A transaction inside another joins it; SQLite allows only one BEGIN.
  let inTransaction = false;
  return {
    prepare(sql: string): Stmt {
      return {
        all: <T,>(...params: unknown[]) => raw.getAllSync<T>(sql, bind(params)),
        get: <T,>(...params: unknown[]) => raw.getFirstSync<T>(sql, bind(params)) ?? undefined,
        run(...params: unknown[]) {
          const r = raw.runSync(sql, bind(params));
          return { changes: r.changes, lastInsertRowid: r.lastInsertRowId };
        },
      };
    },
    exec: (sql: string) => raw.execSync(sql),
    transaction<F extends (...args: any[]) => any>(fn: F): F {
      return ((...args: Parameters<F>) => {
        if (inTransaction) return fn(...args);
        raw.execSync('BEGIN');
        inTransaction = true;
        try {
          const result = fn(...args);
          raw.execSync('COMMIT');
          return result;
        } catch (e) {
          raw.execSync('ROLLBACK');
          throw e;
        } finally {
          inTransaction = false;
        }
      }) as F;
    },
  };
}
