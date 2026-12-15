import { createId } from '../domain/id';
import { DEFAULT_BUDDY_NUDGES } from '../domain/nudges';
import { clampRolloverHour } from '../domain/rollover';
import type {
  ActiveTableView,
  AppSettings,
  AuroraThemeId,
  DatabaseDump,
  LogEntry,
  LogSource,
  Mate,
  TableEntry,
  TableMenuItem,
  TableParticipant,
  TableSession,
  Tracker,
} from '../domain/types';
import type { SqlExecutor } from './executor';
import { SELF_MATE_ID, STARTER_TRACKERS } from './schema';

interface TrackerRow {
  id: string;
  name: string;
  unit: string;
  symbol: string;
  color: string;
  soft_daily_cap: number | null;
  soft_weekly_cap: number | null;
  pinned_to_widget: number;
  sort_order: number;
  archived: number;
  created_at: number;
}

interface LogEntryRow {
  id: string;
  tracker_id: string;
  timestamp: number;
  amount: number;
  note: string | null;
  source: string;
  linked_table_entry_id: string | null;
}

interface MateRow {
  id: string;
  name: string;
  is_self: number;
  is_regular: number;
  created_at: number;
}

interface TableSessionRow {
  id: string;
  title: string;
  currency_code: string;
  tip_percent: number;
  started_at: number;
  settled_at: number | null;
}

interface TableMenuItemRow {
  id: string;
  session_id: string;
  name: string;
  price_minor: number;
  linked_tracker_id: string | null;
  sort_order: number;
}

interface TableParticipantRow {
  id: string;
  session_id: string;
  mate_id: string;
  display_name: string;
  is_self: number;
  is_paid: number;
  last_menu_item_id: string | null;
}

interface TableEntryRow {
  id: string;
  session_id: string;
  participant_id: string;
  menu_item_id: string;
  price_minor_snapshot: number;
  timestamp: number;
}

interface SettingRow {
  key: string;
  value: string;
}

const VALID_THEMES = new Set<AuroraThemeId>(['northern', 'velvet', 'dusk', 'arctic', 'phosphor']);

function mapTracker(row: TrackerRow): Tracker {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    symbol: row.symbol,
    color: row.color,
    softDailyCap: row.soft_daily_cap,
    softWeeklyCap: row.soft_weekly_cap,
    pinnedToWidget: row.pinned_to_widget === 1,
    sortOrder: row.sort_order,
    archived: row.archived === 1,
    createdAt: row.created_at,
  };
}

function mapLogEntry(row: LogEntryRow): LogEntry {
  return {
    id: row.id,
    trackerId: row.tracker_id,
    timestamp: row.timestamp,
    amount: row.amount,
    note: row.note,
    source: row.source as LogSource,
    linkedTableEntryId: row.linked_table_entry_id,
  };
}

function mapMate(row: MateRow): Mate {
  return {
    id: row.id,
    name: row.name,
    isSelf: row.is_self === 1,
    isRegular: row.is_regular === 1,
    createdAt: row.created_at,
  };
}

function mapSession(row: TableSessionRow): TableSession {
  return {
    id: row.id,
    title: row.title,
    currencyCode: row.currency_code,
    tipPercent: row.tip_percent,
    startedAt: row.started_at,
    settledAt: row.settled_at,
  };
}

function mapMenuItem(row: TableMenuItemRow): TableMenuItem {
  return {
    id: row.id,
    sessionId: row.session_id,
    name: row.name,
    priceMinor: row.price_minor,
    linkedTrackerId: row.linked_tracker_id,
    sortOrder: row.sort_order,
  };
}

function mapParticipant(row: TableParticipantRow): TableParticipant {
  return {
    id: row.id,
    sessionId: row.session_id,
    mateId: row.mate_id,
    displayName: row.display_name,
    isSelf: row.is_self === 1,
    isPaid: row.is_paid === 1,
    lastMenuItemId: row.last_menu_item_id,
  };
}

function mapTableEntry(row: TableEntryRow): TableEntry {
  return {
    id: row.id,
    sessionId: row.session_id,
    participantId: row.participant_id,
    menuItemId: row.menu_item_id,
    priceMinorSnapshot: row.price_minor_snapshot,
    timestamp: row.timestamp,
  };
}

// --- Trackers ---

export async function getAllTrackers(db: SqlExecutor, includeArchived = false): Promise<Tracker[]> {
  const rows = await db.getAllAsync<TrackerRow>(
    includeArchived
      ? 'SELECT * FROM trackers ORDER BY sort_order ASC, created_at ASC;'
      : 'SELECT * FROM trackers WHERE archived = 0 ORDER BY sort_order ASC, created_at ASC;'
  );
  return rows.map(mapTracker);
}

export interface TrackerInput {
  name: string;
  unit: string;
  symbol: string;
  color: string;
  softDailyCap: number | null;
  softWeeklyCap: number | null;
  pinnedToWidget: boolean;
}

export async function createTracker(
  db: SqlExecutor,
  input: TrackerInput,
  nowMs = Date.now()
): Promise<Tracker> {
  const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
    'SELECT MAX(sort_order) AS max_order FROM trackers;'
  );
  const sortOrder = (maxRow?.max_order ?? -1) + 1;
  const id = createId();
  const tracker: Tracker = {
    id,
    name: input.name.trim(),
    unit: input.unit.trim() || 'unit',
    symbol: input.symbol,
    color: input.color,
    softDailyCap: input.softDailyCap,
    softWeeklyCap: input.softWeeklyCap,
    pinnedToWidget: input.pinnedToWidget,
    sortOrder,
    archived: false,
    createdAt: nowMs,
  };

  await db.runAsync(
    `INSERT INTO trackers
      (id, name, unit, symbol, color, soft_daily_cap, soft_weekly_cap, pinned_to_widget, sort_order, archived, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?);`,
    [
      tracker.id,
      tracker.name,
      tracker.unit,
      tracker.symbol,
      tracker.color,
      tracker.softDailyCap,
      tracker.softWeeklyCap,
      tracker.pinnedToWidget ? 1 : 0,
      tracker.sortOrder,
      tracker.createdAt,
    ]
  );

  return tracker;
}

export async function updateTracker(
  db: SqlExecutor,
  id: string,
  patch: Partial<TrackerInput & { archived: boolean; sortOrder: number }>
): Promise<void> {
  const existing = await db.getFirstAsync<TrackerRow>('SELECT * FROM trackers WHERE id = ?;', [id]);
  if (!existing) return;

  await db.runAsync(
    `UPDATE trackers
     SET name = ?, unit = ?, symbol = ?, color = ?, soft_daily_cap = ?, soft_weekly_cap = ?,
         pinned_to_widget = ?, sort_order = ?, archived = ?
     WHERE id = ?;`,
    [
      patch.name !== undefined ? patch.name.trim() : existing.name,
      patch.unit !== undefined ? patch.unit.trim() || 'unit' : existing.unit,
      patch.symbol ?? existing.symbol,
      patch.color ?? existing.color,
      patch.softDailyCap !== undefined ? patch.softDailyCap : existing.soft_daily_cap,
      patch.softWeeklyCap !== undefined ? patch.softWeeklyCap : existing.soft_weekly_cap,
      patch.pinnedToWidget !== undefined
        ? patch.pinnedToWidget
          ? 1
          : 0
        : existing.pinned_to_widget,
      patch.sortOrder ?? existing.sort_order,
      patch.archived !== undefined ? (patch.archived ? 1 : 0) : existing.archived,
      id,
    ]
  );
}

export async function deleteTracker(db: SqlExecutor, id: string): Promise<void> {
  await db.runAsync('DELETE FROM trackers WHERE id = ?;', [id]);
}

// --- Log Entries ---

export async function getAllLogEntries(db: SqlExecutor): Promise<LogEntry[]> {
  const rows = await db.getAllAsync<LogEntryRow>(
    'SELECT * FROM log_entries ORDER BY timestamp DESC;'
  );
  return rows.map(mapLogEntry);
}

export async function addLogEntry(
  db: SqlExecutor,
  input: {
    id?: string;
    trackerId: string;
    timestamp?: number;
    amount?: number;
    note?: string | null;
    source?: LogSource;
    linkedTableEntryId?: string | null;
  }
): Promise<LogEntry> {
  const entry: LogEntry = {
    id: input.id ?? createId(),
    trackerId: input.trackerId,
    timestamp: input.timestamp ?? Date.now(),
    amount: Math.max(1, Math.round(input.amount ?? 1)),
    note: input.note?.trim() ? input.note.trim() : null,
    source: input.source ?? 'app',
    linkedTableEntryId: input.linkedTableEntryId ?? null,
  };

  await db.runAsync(
    `INSERT OR IGNORE INTO log_entries
      (id, tracker_id, timestamp, amount, note, source, linked_table_entry_id)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      entry.id,
      entry.trackerId,
      entry.timestamp,
      entry.amount,
      entry.note,
      entry.source,
      entry.linkedTableEntryId,
    ]
  );

  return entry;
}

export async function updateLogEntryNote(
  db: SqlExecutor,
  id: string,
  note: string | null
): Promise<void> {
  const cleaned = note?.trim() ? note.trim() : null;
  await db.runAsync('UPDATE log_entries SET note = ? WHERE id = ?;', [cleaned, id]);
}

export async function deleteLogEntry(db: SqlExecutor, id: string): Promise<void> {
  await db.runAsync('DELETE FROM log_entries WHERE id = ?;', [id]);
}

export async function insertPendingWidgetEntries(
  db: SqlExecutor,
  entries: LogEntry[]
): Promise<void> {
  if (entries.length === 0) return;
  await db.withTransactionAsync(async () => {
    for (const entry of entries) {
      await db.runAsync(
        `INSERT OR IGNORE INTO log_entries
          (id, tracker_id, timestamp, amount, note, source, linked_table_entry_id)
         VALUES (?, ?, ?, ?, ?, 'widget', NULL);`,
        [entry.id, entry.trackerId, entry.timestamp, entry.amount, entry.note]
      );
    }
  });
}

// --- Mates & Tables ---

export async function getAllMates(db: SqlExecutor): Promise<Mate[]> {
  const rows = await db.getAllAsync<MateRow>(
    'SELECT * FROM mates_roster ORDER BY is_self DESC, name ASC;'
  );
  return rows.map(mapMate);
}

export async function upsertMate(
  db: SqlExecutor,
  name: string,
  isRegular = true,
  nowMs = Date.now()
): Promise<Mate> {
  const trimmed = name.trim();
  const existing = await db.getFirstAsync<MateRow>(
    'SELECT * FROM mates_roster WHERE LOWER(name) = LOWER(?) LIMIT 1;',
    [trimmed]
  );
  if (existing) {
    return mapMate(existing);
  }
  const mate: Mate = {
    id: createId(),
    name: trimmed,
    isSelf: false,
    isRegular,
    createdAt: nowMs,
  };
  await db.runAsync(
    `INSERT INTO mates_roster (id, name, is_self, is_regular, created_at)
     VALUES (?, ?, 0, ?, ?);`,
    [mate.id, mate.name, mate.isRegular ? 1 : 0, mate.createdAt]
  );
  return mate;
}

export async function getTableSessions(db: SqlExecutor): Promise<TableSession[]> {
  const rows = await db.getAllAsync<TableSessionRow>(
    'SELECT * FROM table_sessions ORDER BY settled_at IS NOT NULL ASC, started_at DESC;'
  );
  return rows.map(mapSession);
}

export async function getTableView(
  db: SqlExecutor,
  sessionId: string
): Promise<ActiveTableView | null> {
  const sessionRow = await db.getFirstAsync<TableSessionRow>(
    'SELECT * FROM table_sessions WHERE id = ?;',
    [sessionId]
  );
  if (!sessionRow) return null;

  const [menuRows, participantRows, entryRows] = await Promise.all([
    db.getAllAsync<TableMenuItemRow>(
      'SELECT * FROM table_menu_items WHERE session_id = ? ORDER BY sort_order ASC;',
      [sessionId]
    ),
    db.getAllAsync<TableParticipantRow>(
      'SELECT * FROM table_participants WHERE session_id = ? ORDER BY is_self DESC, display_name ASC;',
      [sessionId]
    ),
    db.getAllAsync<TableEntryRow>(
      'SELECT * FROM table_entries WHERE session_id = ? ORDER BY timestamp ASC;',
      [sessionId]
    ),
  ]);

  return {
    session: mapSession(sessionRow),
    menuItems: menuRows.map(mapMenuItem),
    participants: participantRows.map(mapParticipant),
    entries: entryRows.map(mapTableEntry),
  };
}

export interface DefaultMenuPreset {
  name: string;
  priceMinor: number;
  linkedTrackerId: string | null;
}

export async function createTableSession(
  db: SqlExecutor,
  input: {
    title: string;
    currencyCode: string;
    menuPresets?: DefaultMenuPreset[];
    mateNames?: string[];
    nowMs?: number;
  }
): Promise<string> {
  const nowMs = input.nowMs ?? Date.now();
  const sessionId = createId();
  const existingTrackers = await getAllTrackers(db, false);
  const trackerIdSet = new Set(existingTrackers.map((t) => t.id));

  const presets: DefaultMenuPreset[] =
    input.menuPresets && input.menuPresets.length > 0
      ? input.menuPresets
      : [
          {
            name: 'Beer',
            priceMinor: input.currencyCode === 'CZK' ? 6500 : input.currencyCode === 'JPY' ? 600 : 450,
            linkedTrackerId: trackerIdSet.has(STARTER_TRACKERS[0].id)
              ? STARTER_TRACKERS[0].id
              : null,
          },
          {
            name: 'Shot',
            priceMinor: input.currencyCode === 'CZK' ? 8500 : input.currencyCode === 'JPY' ? 700 : 500,
            linkedTrackerId: trackerIdSet.has(STARTER_TRACKERS[1].id)
              ? STARTER_TRACKERS[1].id
              : null,
          },
        ];

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO table_sessions (id, title, currency_code, tip_percent, started_at, settled_at)
       VALUES (?, ?, ?, 0, ?, NULL);`,
      [sessionId, input.title.trim() || 'Night Out', input.currencyCode.toUpperCase(), nowMs]
    );

    let firstMenuItemId: string | null = null;
    for (let i = 0; i < presets.length; i += 1) {
      const p = presets[i];
      const miId = createId();
      if (i === 0) firstMenuItemId = miId;
      await db.runAsync(
        `INSERT INTO table_menu_items (id, session_id, name, price_minor, linked_tracker_id, sort_order)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [miId, sessionId, p.name.trim(), Math.max(0, Math.round(p.priceMinor)), p.linkedTrackerId, i]
      );
    }

    await db.runAsync(
      `INSERT OR IGNORE INTO mates_roster (id, name, is_self, is_regular, created_at)
       VALUES (?, 'Me', 1, 1, ?);`,
      [SELF_MATE_ID, nowMs]
    );

    await db.runAsync(
      `INSERT INTO table_participants (id, session_id, mate_id, display_name, is_self, is_paid, last_menu_item_id)
       VALUES (?, ?, ?, 'Me', 1, 0, ?);`,
      [createId(), sessionId, SELF_MATE_ID, firstMenuItemId]
    );

    for (const rawName of input.mateNames ?? []) {
      const name = rawName.trim();
      if (!name || name.toLowerCase() === 'me') continue;
      let mate = await db.getFirstAsync<MateRow>(
        'SELECT * FROM mates_roster WHERE LOWER(name) = LOWER(?) LIMIT 1;',
        [name]
      );
      if (!mate) {
        const mateId = createId();
        await db.runAsync(
          `INSERT INTO mates_roster (id, name, is_self, is_regular, created_at)
           VALUES (?, ?, 0, 1, ?);`,
          [mateId, name, nowMs]
        );
        mate = { id: mateId, name, is_self: 0, is_regular: 1, created_at: nowMs };
      }
      await db.runAsync(
        `INSERT INTO table_participants (id, session_id, mate_id, display_name, is_self, is_paid, last_menu_item_id)
         VALUES (?, ?, ?, ?, 0, 0, ?);`,
        [createId(), sessionId, mate.id, mate.name, firstMenuItemId]
      );
    }
  });

  return sessionId;
}

export async function addMateToSession(
  db: SqlExecutor,
  sessionId: string,
  name: string,
  defaultMenuItemId: string | null = null,
  nowMs = Date.now()
): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;

  const mate = await upsertMate(db, trimmed, true, nowMs);
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM table_participants WHERE session_id = ? AND mate_id = ? LIMIT 1;',
    [sessionId, mate.id]
  );
  if (existing) return;

  await db.runAsync(
    `INSERT INTO table_participants (id, session_id, mate_id, display_name, is_self, is_paid, last_menu_item_id)
     VALUES (?, ?, ?, ?, ?, 0, ?);`,
    [createId(), sessionId, mate.id, mate.name, mate.isSelf ? 1 : 0, defaultMenuItemId]
  );
}

export async function upsertTableMenuItem(
  db: SqlExecutor,
  input: {
    id?: string;
    sessionId: string;
    name: string;
    priceMinor: number;
    linkedTrackerId: string | null;
  }
): Promise<void> {
  const safePrice = Math.max(0, Math.round(input.priceMinor));
  if (input.id) {
    await db.runAsync(
      `UPDATE table_menu_items SET name = ?, price_minor = ?, linked_tracker_id = ? WHERE id = ?;`,
      [input.name.trim(), safePrice, input.linkedTrackerId, input.id]
    );
    return;
  }

  const maxRow = await db.getFirstAsync<{ max_order: number | null }>(
    'SELECT MAX(sort_order) AS max_order FROM table_menu_items WHERE session_id = ?;',
    [input.sessionId]
  );
  await db.runAsync(
    `INSERT INTO table_menu_items (id, session_id, name, price_minor, linked_tracker_id, sort_order)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [
      createId(),
      input.sessionId,
      input.name.trim(),
      safePrice,
      input.linkedTrackerId,
      (maxRow?.max_order ?? -1) + 1,
    ]
  );
}

export async function updateTableSessionMeta(
  db: SqlExecutor,
  sessionId: string,
  patch: { title?: string; tipPercent?: number; settledAt?: number | null }
): Promise<void> {
  const existing = await db.getFirstAsync<TableSessionRow>(
    'SELECT * FROM table_sessions WHERE id = ?;',
    [sessionId]
  );
  if (!existing) return;

  await db.runAsync(
    `UPDATE table_sessions SET title = ?, tip_percent = ?, settled_at = ? WHERE id = ?;`,
    [
      patch.title !== undefined ? patch.title.trim() || existing.title : existing.title,
      patch.tipPercent !== undefined ? patch.tipPercent : existing.tip_percent,
      patch.settledAt !== undefined ? patch.settledAt : existing.settled_at,
      sessionId,
    ]
  );
}

export async function toggleParticipantPaid(
  db: SqlExecutor,
  participantId: string,
  isPaid: boolean
): Promise<void> {
  await db.runAsync('UPDATE table_participants SET is_paid = ? WHERE id = ?;', [
    isPaid ? 1 : 0,
    participantId,
  ]);
}

/**
 * Adds a drink to a mate's tab atomically.
 * If the mate is "Me" and the menu item is linked to a personal tracker,
 * inserts a matching personal `log_entries` row in the same transaction.
 */
export async function addTableDrink(
  db: SqlExecutor,
  sessionId: string,
  participantId: string,
  menuItemId: string,
  nowMs = Date.now()
): Promise<{ tableEntryId: string; linkedLogEntryId: string | null }> {
  const participant = await db.getFirstAsync<TableParticipantRow>(
    'SELECT * FROM table_participants WHERE id = ? AND session_id = ?;',
    [participantId, sessionId]
  );
  const menuItem = await db.getFirstAsync<TableMenuItemRow>(
    'SELECT * FROM table_menu_items WHERE id = ? AND session_id = ?;',
    [menuItemId, sessionId]
  );
  if (!participant || !menuItem) {
    throw new Error('Participant or menu item not found for this table session.');
  }

  const tableEntryId = createId();
  let linkedLogEntryId: string | null = null;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO table_entries (id, session_id, participant_id, menu_item_id, price_minor_snapshot, timestamp)
       VALUES (?, ?, ?, ?, ?, ?);`,
      [tableEntryId, sessionId, participantId, menuItemId, menuItem.price_minor, nowMs]
    );

    await db.runAsync(
      'UPDATE table_participants SET last_menu_item_id = ? WHERE id = ?;',
      [menuItemId, participantId]
    );

    if (participant.is_self === 1 && menuItem.linked_tracker_id) {
      const trackerExists = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM trackers WHERE id = ? LIMIT 1;',
        [menuItem.linked_tracker_id]
      );
      if (trackerExists) {
        linkedLogEntryId = createId();
        await db.runAsync(
          `INSERT INTO log_entries (id, tracker_id, timestamp, amount, note, source, linked_table_entry_id)
           VALUES (?, ?, ?, 1, NULL, 'mates', ?);`,
          [linkedLogEntryId, menuItem.linked_tracker_id, nowMs, tableEntryId]
        );
      }
    }
  });

  return { tableEntryId, linkedLogEntryId };
}

/**
 * Undoes the most recent drink for a participant (optionally filtered by menuItemId),
 * atomically removing any linked personal `log_entries` row as well.
 */
export async function undoLastTableDrink(
  db: SqlExecutor,
  sessionId: string,
  participantId: string,
  menuItemId?: string
): Promise<boolean> {
  const latest = menuItemId
    ? await db.getFirstAsync<TableEntryRow>(
        `SELECT * FROM table_entries
         WHERE session_id = ? AND participant_id = ? AND menu_item_id = ?
         ORDER BY timestamp DESC, rowid DESC LIMIT 1;`,
        [sessionId, participantId, menuItemId]
      )
    : await db.getFirstAsync<TableEntryRow>(
        `SELECT * FROM table_entries
         WHERE session_id = ? AND participant_id = ?
         ORDER BY timestamp DESC, rowid DESC LIMIT 1;`,
        [sessionId, participantId]
      );

  if (!latest) return false;

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM log_entries WHERE linked_table_entry_id = ?;', [latest.id]);
    await db.runAsync('DELETE FROM table_entries WHERE id = ?;', [latest.id]);
  });

  return true;
}

// --- Settings ---

export async function getSettings(db: SqlExecutor): Promise<AppSettings> {
  const rows = await db.getAllAsync<SettingRow>('SELECT key, value FROM app_settings;');
  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.key, row.value);
  }

  const rawTheme = map.get('auroraTheme') ?? 'northern';
  const auroraTheme: AuroraThemeId = VALID_THEMES.has(rawTheme as AuroraThemeId)
    ? (rawTheme as AuroraThemeId)
    : 'northern';

  const rolloverHour = clampRolloverHour(Number(map.get('rolloverHour') ?? '4'));
  const defaultCurrency = (map.get('defaultCurrency') ?? 'EUR').toUpperCase();

  let buddyNudges = [...DEFAULT_BUDDY_NUDGES];
  const rawNudges = map.get('buddyNudges');
  if (rawNudges) {
    try {
      const parsed = JSON.parse(rawNudges);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0);
        if (cleaned.length > 0) {
          buddyNudges = cleaned;
        }
      }
    } catch {
      buddyNudges = [...DEFAULT_BUDDY_NUDGES];
    }
  }

  const secretThemeUnlocked = map.get('secretThemeUnlocked') === '1';

  return {
    auroraTheme,
    rolloverHour,
    defaultCurrency,
    buddyNudges,
    ...(secretThemeUnlocked ? { secretThemeUnlocked: true } : {}),
  };
}

export async function updateSettings(
  db: SqlExecutor,
  patch: Partial<AppSettings>
): Promise<void> {
  const pairs: [string, string][] = [];
  if (patch.auroraTheme !== undefined) {
    pairs.push(['auroraTheme', patch.auroraTheme]);
  }
  if (patch.rolloverHour !== undefined) {
    pairs.push(['rolloverHour', String(clampRolloverHour(patch.rolloverHour))]);
  }
  if (patch.defaultCurrency !== undefined) {
    pairs.push(['defaultCurrency', patch.defaultCurrency.toUpperCase()]);
  }
  if (patch.buddyNudges !== undefined) {
    pairs.push(['buddyNudges', JSON.stringify(patch.buddyNudges)]);
  }
  if (patch.secretThemeUnlocked !== undefined) {
    pairs.push(['secretThemeUnlocked', patch.secretThemeUnlocked ? '1' : '0']);
  }

  await db.withTransactionAsync(async () => {
    for (const [key, value] of pairs) {
      await db.runAsync(
        `INSERT INTO app_settings (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
        [key, value]
      );
    }
  });
}

// --- Backup Export & Import ---

export async function exportDatabaseDump(db: SqlExecutor): Promise<DatabaseDump> {
  const [
    trackers,
    logEntries,
    mates,
    tableSessions,
    tableMenuItems,
    tableParticipants,
    tableEntries,
    settings,
  ] = await Promise.all([
    getAllTrackers(db, true),
    getAllLogEntries(db),
    getAllMates(db),
    getTableSessions(db),
    db.getAllAsync<TableMenuItemRow>('SELECT * FROM table_menu_items ORDER BY sort_order ASC;'),
    db.getAllAsync<TableParticipantRow>('SELECT * FROM table_participants;'),
    db.getAllAsync<TableEntryRow>('SELECT * FROM table_entries ORDER BY timestamp ASC;'),
    getSettings(db),
  ]);

  return {
    trackers,
    logEntries,
    mates,
    tableSessions,
    tableMenuItems: tableMenuItems.map(mapMenuItem),
    tableParticipants: tableParticipants.map(mapParticipant),
    tableEntries: tableEntries.map(mapTableEntry),
    settings,
  };
}

export async function importDatabaseDump(
  db: SqlExecutor,
  dump: DatabaseDump
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM table_entries;
      DELETE FROM table_participants;
      DELETE FROM table_menu_items;
      DELETE FROM table_sessions;
      DELETE FROM mates_roster;
      DELETE FROM log_entries;
      DELETE FROM trackers;
      DELETE FROM app_settings;
    `);

    for (const t of dump.trackers) {
      await db.runAsync(
        `INSERT INTO trackers
          (id, name, unit, symbol, color, soft_daily_cap, soft_weekly_cap, pinned_to_widget, sort_order, archived, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          t.id,
          t.name,
          t.unit,
          t.symbol,
          t.color,
          t.softDailyCap,
          t.softWeeklyCap,
          t.pinnedToWidget ? 1 : 0,
          t.sortOrder,
          t.archived ? 1 : 0,
          t.createdAt,
        ]
      );
    }

    for (const e of dump.logEntries) {
      await db.runAsync(
        `INSERT INTO log_entries (id, tracker_id, timestamp, amount, note, source, linked_table_entry_id)
         VALUES (?, ?, ?, ?, ?, ?, ?);`,
        [e.id, e.trackerId, e.timestamp, e.amount, e.note, e.source, e.linkedTableEntryId]
      );
    }

    for (const m of dump.mates) {
      await db.runAsync(
        `INSERT INTO mates_roster (id, name, is_self, is_regular, created_at)
         VALUES (?, ?, ?, ?, ?);`,
        [m.id, m.name, m.isSelf ? 1 : 0, m.isRegular ? 1 : 0, m.createdAt]
      );
    }

    for (const s of dump.tableSessions) {
      await db.runAsync(
        `INSERT INTO table_sessions (id, title, currency_code, tip_percent, started_at, settled_at)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [s.id, s.title, s.currencyCode, s.tipPercent, s.startedAt, s.settledAt]
      );
    }

    for (const mi of dump.tableMenuItems) {
      await db.runAsync(
        `INSERT INTO table_menu_items (id, session_id, name, price_minor, linked_tracker_id, sort_order)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [mi.id, mi.sessionId, mi.name, mi.priceMinor, mi.linkedTrackerId, mi.sortOrder]
      );
    }

    for (const p of dump.tableParticipants) {
      await db.runAsync(
        `INSERT INTO table_participants (id, session_id, mate_id, display_name, is_self, is_paid, last_menu_item_id)
         VALUES (?, ?, ?, ?, ?, ?, ?);`,
        [p.id, p.sessionId, p.mateId, p.displayName, p.isSelf ? 1 : 0, p.isPaid ? 1 : 0, p.lastMenuItemId]
      );
    }

    for (const te of dump.tableEntries) {
      await db.runAsync(
        `INSERT INTO table_entries (id, session_id, participant_id, menu_item_id, price_minor_snapshot, timestamp)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [te.id, te.sessionId, te.participantId, te.menuItemId, te.priceMinorSnapshot, te.timestamp]
      );
    }

    const settingPairs: [string, string][] = [
      ['auroraTheme', dump.settings.auroraTheme],
      ['rolloverHour', String(clampRolloverHour(dump.settings.rolloverHour))],
      ['defaultCurrency', dump.settings.defaultCurrency.toUpperCase()],
      ['buddyNudges', JSON.stringify(dump.settings.buddyNudges)],
      ['secretThemeUnlocked', dump.settings.secretThemeUnlocked ? '1' : '0'],
    ];
    for (const [key, value] of settingPairs) {
      await db.runAsync('INSERT INTO app_settings (key, value) VALUES (?, ?);', [key, value]);
    }
  });
}
