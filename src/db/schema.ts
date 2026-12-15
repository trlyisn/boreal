import { DEFAULT_BUDDY_NUDGES } from '../domain/nudges';
import type { SqlExecutor } from './executor';

export const SCHEMA_VERSION = 1;

const MIGRATION_V1 = `
CREATE TABLE IF NOT EXISTS trackers (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  symbol TEXT NOT NULL,
  color TEXT NOT NULL,
  soft_daily_cap INTEGER,
  soft_weekly_cap INTEGER,
  pinned_to_widget INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS log_entries (
  id TEXT PRIMARY KEY NOT NULL,
  tracker_id TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  amount INTEGER NOT NULL DEFAULT 1,
  note TEXT,
  source TEXT NOT NULL DEFAULT 'app',
  linked_table_entry_id TEXT,
  FOREIGN KEY (tracker_id) REFERENCES trackers(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_log_entries_timestamp ON log_entries(timestamp);
CREATE INDEX IF NOT EXISTS idx_log_entries_tracker_id ON log_entries(tracker_id);
CREATE INDEX IF NOT EXISTS idx_log_entries_linked_table ON log_entries(linked_table_entry_id);

CREATE TABLE IF NOT EXISTS mates_roster (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  is_self INTEGER NOT NULL DEFAULT 0,
  is_regular INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS table_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  currency_code TEXT NOT NULL DEFAULT 'EUR',
  tip_percent REAL NOT NULL DEFAULT 0,
  started_at INTEGER NOT NULL,
  settled_at INTEGER
);

CREATE TABLE IF NOT EXISTS table_menu_items (
  id TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL,
  name TEXT NOT NULL,
  price_minor INTEGER NOT NULL,
  linked_tracker_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (session_id) REFERENCES table_sessions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS table_participants (
  id TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL,
  mate_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  is_self INTEGER NOT NULL DEFAULT 0,
  is_paid INTEGER NOT NULL DEFAULT 0,
  last_menu_item_id TEXT,
  FOREIGN KEY (session_id) REFERENCES table_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (mate_id) REFERENCES mates_roster(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS table_entries (
  id TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  menu_item_id TEXT NOT NULL,
  price_minor_snapshot INTEGER NOT NULL,
  timestamp INTEGER NOT NULL,
  FOREIGN KEY (session_id) REFERENCES table_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (participant_id) REFERENCES table_participants(id) ON DELETE CASCADE,
  FOREIGN KEY (menu_item_id) REFERENCES table_menu_items(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_table_entries_session_id ON table_entries(session_id);
CREATE INDEX IF NOT EXISTS idx_table_entries_participant_id ON table_entries(participant_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
`;

export const STARTER_TRACKERS = [
  {
    id: 'starter-beer',
    name: 'Beer',
    unit: 'pint',
    symbol: 'mug.fill',
    color: '#2DE2A6',
    sortOrder: 0,
  },
  {
    id: 'starter-shots',
    name: 'Shots',
    unit: 'shot',
    symbol: 'wineglass.fill',
    color: '#FF9E44',
    sortOrder: 1,
  },
  {
    id: 'starter-snus',
    name: 'Snus',
    unit: 'pouch',
    symbol: 'capsule.fill',
    color: '#29C7E8',
    sortOrder: 2,
  },
  {
    id: 'starter-vape',
    name: 'Vape',
    unit: 'session',
    symbol: 'cloud.fill',
    color: '#9D7BFF',
    sortOrder: 3,
  },
] as const;

export const SELF_MATE_ID = 'mate-self';

export async function runMigrations(db: SqlExecutor): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version;');
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion < 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATION_V1);
      await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION};`);
    });
  }
}

export async function seedInitialData(
  db: SqlExecutor,
  defaultCurrency = 'EUR',
  nowMs = Date.now()
): Promise<void> {
  const trackerCount = await db.getFirstAsync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM trackers;'
  );

  await db.withTransactionAsync(async () => {
    if ((trackerCount?.cnt ?? 0) === 0) {
      for (const t of STARTER_TRACKERS) {
        await db.runAsync(
          `INSERT OR IGNORE INTO trackers
            (id, name, unit, symbol, color, soft_daily_cap, soft_weekly_cap, pinned_to_widget, sort_order, archived, created_at)
           VALUES (?, ?, ?, ?, ?, NULL, NULL, 1, ?, 0, ?);`,
          [t.id, t.name, t.unit, t.symbol, t.color, t.sortOrder, nowMs]
        );
      }
    }

    await db.runAsync(
      `INSERT OR IGNORE INTO mates_roster (id, name, is_self, is_regular, created_at)
       VALUES (?, 'Me', 1, 1, ?);`,
      [SELF_MATE_ID, nowMs]
    );

    const defaults: Record<string, string> = {
      auroraTheme: 'northern',
      rolloverHour: '4',
      defaultCurrency: defaultCurrency.toUpperCase(),
      buddyNudges: JSON.stringify([...DEFAULT_BUDDY_NUDGES]),
    };

    for (const [key, value] of Object.entries(defaults)) {
      await db.runAsync(
        `INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?);`,
        [key, value]
      );
    }
  });
}
