import { DEFAULT_BUDDY_NUDGES } from './nudges';
import { clampRolloverHour } from './rollover';
import type { AuroraThemeId, BackupEnvelope, DatabaseDump } from './types';

export const BACKUP_SCHEMA_VERSION = 1;

const VALID_THEMES = new Set<AuroraThemeId>(['northern', 'velvet', 'dusk', 'arctic', 'phosphor']);
const VALID_SOURCES = new Set(['app', 'widget', 'mates']);

export type BackupParseResult =
  | { ok: true; envelope: BackupEnvelope }
  | { ok: false; error: string };

export function serializeBackup(
  data: DatabaseDump,
  appVersion: string,
  exportedAt: number
): string {
  const envelope: BackupEnvelope = {
    app: 'boreal',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appVersion,
    exportedAt,
    data,
  };
  return JSON.stringify(envelope, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isFiniteNum(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNullableString(value: unknown): boolean {
  return value === null || typeof value === 'string';
}

function isNullableNum(value: unknown): boolean {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

export function parseAndValidateBackup(rawJson: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Selected file is not valid JSON.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Backup root must be a JSON object.' };
  }

  if (parsed.app !== 'boreal') {
    return { ok: false, error: 'This file is not a Boreal backup.' };
  }

  if (parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup schema version (${String(parsed.schemaVersion)}).`,
    };
  }

  if (!isRecord(parsed.data)) {
    return { ok: false, error: 'Backup is missing its data payload.' };
  }

  const data = parsed.data;
  const requiredArrays = [
    'trackers',
    'logEntries',
    'mates',
    'tableSessions',
    'tableMenuItems',
    'tableParticipants',
    'tableEntries',
  ] as const;

  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      return { ok: false, error: `Backup is missing valid "${key}" array.` };
    }
  }

  if (!isRecord(data.settings)) {
    return { ok: false, error: 'Backup is missing valid "settings" object.' };
  }

  for (const t of data.trackers as unknown[]) {
    if (
      !isRecord(t) ||
      !isString(t.id) ||
      !isString(t.name) ||
      !isString(t.unit) ||
      !isString(t.symbol) ||
      !isString(t.color) ||
      !isNullableNum(t.softDailyCap) ||
      !isNullableNum(t.softWeeklyCap) ||
      typeof t.pinnedToWidget !== 'boolean' ||
      !isFiniteNum(t.sortOrder) ||
      typeof t.archived !== 'boolean' ||
      !isFiniteNum(t.createdAt)
    ) {
      return { ok: false, error: 'Backup contains an invalid tracker record.' };
    }
  }

  for (const e of data.logEntries as unknown[]) {
    if (
      !isRecord(e) ||
      !isString(e.id) ||
      !isString(e.trackerId) ||
      !isFiniteNum(e.timestamp) ||
      !isFiniteNum(e.amount) ||
      !isNullableString(e.note) ||
      !isString(e.source) ||
      !VALID_SOURCES.has(e.source) ||
      !isNullableString(e.linkedTableEntryId)
    ) {
      return { ok: false, error: 'Backup contains an invalid log entry record.' };
    }
  }

  for (const m of data.mates as unknown[]) {
    if (
      !isRecord(m) ||
      !isString(m.id) ||
      !isString(m.name) ||
      typeof m.isSelf !== 'boolean' ||
      typeof m.isRegular !== 'boolean' ||
      !isFiniteNum(m.createdAt)
    ) {
      return { ok: false, error: 'Backup contains an invalid mate record.' };
    }
  }

  for (const s of data.tableSessions as unknown[]) {
    if (
      !isRecord(s) ||
      !isString(s.id) ||
      !isString(s.title) ||
      !isString(s.currencyCode) ||
      !isFiniteNum(s.tipPercent) ||
      !isFiniteNum(s.startedAt) ||
      !isNullableNum(s.settledAt)
    ) {
      return { ok: false, error: 'Backup contains an invalid table session record.' };
    }
  }

  for (const mi of data.tableMenuItems as unknown[]) {
    if (
      !isRecord(mi) ||
      !isString(mi.id) ||
      !isString(mi.sessionId) ||
      !isString(mi.name) ||
      !isFiniteNum(mi.priceMinor) ||
      !isNullableString(mi.linkedTrackerId) ||
      !isFiniteNum(mi.sortOrder)
    ) {
      return { ok: false, error: 'Backup contains an invalid table menu item record.' };
    }
  }

  for (const p of data.tableParticipants as unknown[]) {
    if (
      !isRecord(p) ||
      !isString(p.id) ||
      !isString(p.sessionId) ||
      !isString(p.mateId) ||
      !isString(p.displayName) ||
      typeof p.isSelf !== 'boolean' ||
      typeof p.isPaid !== 'boolean' ||
      !isNullableString(p.lastMenuItemId)
    ) {
      return { ok: false, error: 'Backup contains an invalid table participant record.' };
    }
  }

  for (const te of data.tableEntries as unknown[]) {
    if (
      !isRecord(te) ||
      !isString(te.id) ||
      !isString(te.sessionId) ||
      !isString(te.participantId) ||
      !isString(te.menuItemId) ||
      !isFiniteNum(te.priceMinorSnapshot) ||
      !isFiniteNum(te.timestamp)
    ) {
      return { ok: false, error: 'Backup contains an invalid table entry record.' };
    }
  }

  const s = data.settings;
  const auroraTheme: AuroraThemeId =
    isString(s.auroraTheme) && VALID_THEMES.has(s.auroraTheme as AuroraThemeId)
      ? (s.auroraTheme as AuroraThemeId)
      : 'northern';
  const rolloverHour = isFiniteNum(s.rolloverHour) ? clampRolloverHour(s.rolloverHour) : 4;
  const defaultCurrency =
    isString(s.defaultCurrency) && s.defaultCurrency.trim().length === 3
      ? s.defaultCurrency.toUpperCase()
      : 'EUR';
  const buddyNudges = Array.isArray(s.buddyNudges)
    ? s.buddyNudges.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [...DEFAULT_BUDDY_NUDGES];
  const secretThemeUnlocked = s.secretThemeUnlocked === true;

  return {
    ok: true,
    envelope: {
      app: 'boreal',
      schemaVersion: BACKUP_SCHEMA_VERSION,
      appVersion: isString(parsed.appVersion) ? parsed.appVersion : '0.0.0',
      exportedAt: isFiniteNum(parsed.exportedAt) ? parsed.exportedAt : Date.now(),
      data: {
        trackers: data.trackers as BackupEnvelope['data']['trackers'],
        logEntries: data.logEntries as BackupEnvelope['data']['logEntries'],
        mates: data.mates as BackupEnvelope['data']['mates'],
        tableSessions: data.tableSessions as BackupEnvelope['data']['tableSessions'],
        tableMenuItems: data.tableMenuItems as BackupEnvelope['data']['tableMenuItems'],
        tableParticipants: data.tableParticipants as BackupEnvelope['data']['tableParticipants'],
        tableEntries: data.tableEntries as BackupEnvelope['data']['tableEntries'],
        settings: {
          auroraTheme,
          rolloverHour,
          defaultCurrency,
          buddyNudges: buddyNudges.length > 0 ? buddyNudges : [...DEFAULT_BUDDY_NUDGES],
          ...(secretThemeUnlocked ? { secretThemeUnlocked: true } : {}),
        },
      },
    },
  };
}
