import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SqlExecutor, SqlParam, SqlRunResult } from '../../src/db/executor';
import {
  addLogEntry,
  addMateToSession,
  addTableDrink,
  createTableSession,
  createTracker,
  deleteLogEntry,
  exportDatabaseDump,
  getAllLogEntries,
  getAllMates,
  getAllTrackers,
  getSettings,
  getTableSessions,
  getTableView,
  importDatabaseDump,
  insertPendingWidgetEntries,
  toggleParticipantPaid,
  undoLastTableDrink,
  updateLogEntryNote,
  updateSettings,
  updateTableSessionMeta,
  updateTracker,
  upsertTableMenuItem,
} from '../../src/db/repositories';
import { runMigrations, SCHEMA_VERSION, seedInitialData } from '../../src/db/schema';

function createNodeSqliteExecutor(): { executor: SqlExecutor; raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  let txDepth = 0;

  const executor: SqlExecutor = {
    async execAsync(sql: string): Promise<void> {
      raw.exec(sql);
    },
    async runAsync(sql: string, params: SqlParam[] = []): Promise<SqlRunResult> {
      const stmt = raw.prepare(sql);
      const result = stmt.run(...(params as SQLInputValue[]));
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    async getAllAsync<T>(sql: string, params: SqlParam[] = []): Promise<T[]> {
      const stmt = raw.prepare(sql);
      return stmt.all(...(params as SQLInputValue[])) as T[];
    },
    async getFirstAsync<T>(sql: string, params: SqlParam[] = []): Promise<T | null> {
      const stmt = raw.prepare(sql);
      const row = stmt.get(...(params as SQLInputValue[]));
      return (row ?? null) as T | null;
    },
    async withTransactionAsync(task: () => Promise<void>): Promise<void> {
      if (txDepth > 0) {
        txDepth += 1;
        try {
          await task();
        } finally {
          txDepth -= 1;
        }
        return;
      }
      raw.exec('BEGIN IMMEDIATE;');
      txDepth = 1;
      try {
        await task();
        raw.exec('COMMIT;');
      } catch (err) {
        raw.exec('ROLLBACK;');
        throw err;
      } finally {
        txDepth = 0;
      }
    },
  };

  return { executor, raw };
}

describe('SQLite repositories', () => {
  let db: SqlExecutor;
  let raw: DatabaseSync;

  beforeEach(async () => {
    const setup = createNodeSqliteExecutor();
    db = setup.executor;
    raw = setup.raw;
    await runMigrations(db);
    await seedInitialData(db, 'CZK', 1000);
  });

  afterEach(() => {
    raw.close();
  });

  it('sets PRAGMA user_version and seeds starter trackers & Me idempotently', async () => {
    const vRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
    expect(vRow?.user_version).toBe(SCHEMA_VERSION);

    // Run seeding again to confirm idempotency
    await seedInitialData(db, 'USD', 2000);

    const trackers = await getAllTrackers(db);
    expect(trackers.map((t) => t.name)).toEqual(['Beer', 'Shots', 'Snus', 'Vape']);
    expect(trackers.every((t) => t.pinnedToWidget)).toBe(true);

    const mates = await getAllMates(db);
    expect(mates).toHaveLength(1);
    expect(mates[0].name).toBe('Me');
    expect(mates[0].isSelf).toBe(true);

    const settings = await getSettings(db);
    expect(settings.defaultCurrency).toBe('CZK');
    expect(settings.rolloverHour).toBe(4);
    expect(settings.auroraTheme).toBe('northern');
  });

  it('supports tracker CRUD, log entry notes, and idempotent widget ingestion', async () => {
    const custom = await createTracker(
      db,
      {
        name: 'Coffee',
        unit: 'cup',
        symbol: 'cup.and.saucer.fill',
        color: '#72EFDD',
        softDailyCap: 3,
        softWeeklyCap: null,
        pinnedToWidget: false,
      },
      5000
    );

    await updateTracker(db, custom.id, { name: 'Espresso', softDailyCap: 2 });
    const trackers = await getAllTrackers(db);
    expect(trackers.find((t) => t.id === custom.id)?.name).toBe('Espresso');

    const entry = await addLogEntry(db, { trackerId: custom.id, timestamp: 6000, note: 'morning' });
    await updateLogEntryNote(db, entry.id, 'iced double');

    await insertPendingWidgetEntries(db, [
      { id: 'w-1', trackerId: custom.id, timestamp: 7000, amount: 1, note: null, source: 'widget', linkedTableEntryId: null },
      { id: 'w-1', trackerId: custom.id, timestamp: 7000, amount: 1, note: null, source: 'widget', linkedTableEntryId: null },
    ]);

    const logs = await getAllLogEntries(db);
    expect(logs).toHaveLength(2);
    expect(logs.find((l) => l.id === entry.id)?.note).toBe('iced double');
    expect(logs.find((l) => l.id === 'w-1')?.source).toBe('widget');

    await deleteLogEntry(db, entry.id);
    expect(await getAllLogEntries(db)).toHaveLength(1);
  });

  it('atomically syncs Mates drinks for Me into personal logbook and removes both on undo', async () => {
    const sessionId = await createTableSession(db, {
      title: 'Friday Pub',
      currencyCode: 'EUR',
      mateNames: ['Alex'],
      nowMs: 10000,
    });

    await addMateToSession(db, sessionId, 'Maya', null, 10001);
    const view1 = await getTableView(db, sessionId);
    expect(view1).not.toBeNull();
    const me = view1!.participants.find((p) => p.isSelf)!;
    const alex = view1!.participants.find((p) => p.displayName === 'Alex')!;
    const beerItem = view1!.menuItems.find((m) => m.name === 'Beer')!;

    // Update menu price mid-night — previous drink keeps old snapshot!
    const { tableEntryId, linkedLogEntryId } = await addTableDrink(
      db,
      sessionId,
      me.id,
      beerItem.id,
      11000
    );
    expect(linkedLogEntryId).not.toBeNull();

    await upsertTableMenuItem(db, {
      id: beerItem.id,
      sessionId,
      name: 'Beer',
      priceMinor: 600,
      linkedTrackerId: beerItem.linkedTrackerId,
    });
    await addTableDrink(db, sessionId, me.id, beerItem.id, 12000);
    await addTableDrink(db, sessionId, alex.id, beerItem.id, 12500);

    // Me has 2 linked personal log entries; Alex's drink does NOT pollute personal logbook
    let logs = await getAllLogEntries(db);
    expect(logs).toHaveLength(2);
    expect(logs.every((l) => l.source === 'mates')).toBe(true);

    const view2 = await getTableView(db, sessionId);
    const meEntries = view2!.entries.filter((e) => e.participantId === me.id);
    expect(meEntries.map((e) => e.priceMinorSnapshot)).toEqual([450, 600]);
    expect(meEntries[0].id).toBe(tableEntryId);

    // Undo latest drink for Me -> removes both table entry and linked log entry
    const undone = await undoLastTableDrink(db, sessionId, me.id);
    expect(undone).toBe(true);
    logs = await getAllLogEntries(db);
    expect(logs).toHaveLength(1);
    expect(logs[0].linkedTableEntryId).toBe(tableEntryId);

    // Toggle paid, tip %, settle session
    await toggleParticipantPaid(db, alex.id, true);
    await updateTableSessionMeta(db, sessionId, { tipPercent: 10, settledAt: 15000 });
    const sessions = await getTableSessions(db);
    expect(sessions[0].tipPercent).toBe(10);
    expect(sessions[0].settledAt).toBe(15000);
  });

  it('exports and atomically restores a complete database backup', async () => {
    await updateSettings(db, {
      auroraTheme: 'dusk',
      rolloverHour: 5,
      defaultCurrency: 'USD',
      buddyNudges: ['chill out champ'],
    });
    await addLogEntry(db, { trackerId: 'starter-beer', timestamp: 9000, note: 'rooftop' });
    await createTableSession(db, { title: 'Rooftop', currencyCode: 'USD', mateNames: ['Sam'] });

    const dump = await exportDatabaseDump(db);

    // Wipe via a fresh DB and restore into it
    const fresh = createNodeSqliteExecutor();
    await runMigrations(fresh.executor);
    await importDatabaseDump(fresh.executor, dump);

    const restored = await exportDatabaseDump(fresh.executor);
    expect(restored.settings).toEqual(dump.settings);
    expect(restored.logEntries).toEqual(dump.logEntries);
    expect(restored.tableSessions).toEqual(dump.tableSessions);
    expect(restored.tableParticipants).toEqual(dump.tableParticipants);
    expect(restored.trackers).toEqual(dump.trackers);
    fresh.raw.close();
  });
});
