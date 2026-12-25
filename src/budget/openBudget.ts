import { type SQLiteDatabase, backupDatabaseSync, deserializeDatabaseSync, openDatabaseSync } from 'expo-sqlite';

import { type Budget, checkBudgetCopy, createBudget, plainSqliteBytes } from './budget';

export interface OpenBudget extends Budget {
  /** The whole budget as one file, readable by the Finance Dashboard app too. */
  exportBytes(): Uint8Array;
  /** Replaces the whole budget. Throws, changing nothing, if the file is no good. */
  importBytes(bytes: Uint8Array): void;
}

/** The budget's database on the phone. Kept apart from budget.ts so tests never load the native module. */
export function openBudget(): OpenBudget {
  const db: SQLiteDatabase = openDatabaseSync('finance.db');
  const budget = createBudget(db);
  return {
    ...budget,
    exportBytes: () => db.serializeSync(),
    importBytes(bytes) {
      const copy = deserializeDatabaseSync(plainSqliteBytes(bytes));
      try {
        const problem = checkBudgetCopy(copy);
        if (problem) throw new Error(problem);
        backupDatabaseSync({ sourceDatabase: copy, destDatabase: db });
      } finally {
        copy.closeSync();
      }
      budget.reloaded();
    },
  };
}
