import * as SQLite from 'expo-sqlite';
import type { SqlExecutor, SqlParam, SqlRunResult } from './executor';
import { runMigrations, seedInitialData } from './schema';

const DB_NAME = 'boreal.db';

function wrapExpoDatabase(db: SQLite.SQLiteDatabase): SqlExecutor {
  return {
    execAsync: (sql: string) => db.execAsync(sql),
    runAsync: async (sql: string, params: SqlParam[] = []): Promise<SqlRunResult> => {
      const result = await db.runAsync(sql, params);
      return {
        changes: result.changes,
        lastInsertRowId: result.lastInsertRowId,
      };
    },
    getAllAsync: <T>(sql: string, params: SqlParam[] = []): Promise<T[]> =>
      db.getAllAsync<T>(sql, params),
    getFirstAsync: <T>(sql: string, params: SqlParam[] = []): Promise<T | null> =>
      db.getFirstAsync<T>(sql, params),
    withTransactionAsync: (task: () => Promise<void>) => db.withTransactionAsync(task),
  };
}

let cachedExecutor: Promise<SqlExecutor> | null = null;

export function openBorealDatabase(defaultCurrency = 'EUR'): Promise<SqlExecutor> {
  if (!cachedExecutor) {
    cachedExecutor = (async () => {
      const rawDb = await SQLite.openDatabaseAsync(DB_NAME);
      const executor = wrapExpoDatabase(rawDb);
      await runMigrations(executor);
      await seedInitialData(executor, defaultCurrency);
      return executor;
    })();
  }
  return cachedExecutor;
}
