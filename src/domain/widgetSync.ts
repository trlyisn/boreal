import { evaluateBuddyNudge, resolveBuddyPhrases } from './nudges';
import { getDayRange, getEffectiveDayKey, getWeekRange } from './rollover';
import { computeCountsByTracker } from './stats';
import type {
  AppSettings,
  AuroraThemeId,
  LogEntry,
  PendingWidgetLog,
  Tracker,
  WidgetSnapshot,
} from './types';

export const MAX_WIDGET_TRACKERS = 4;

export interface AuroraPaletteHex {
  base: string;
  ribbon1: string;
  ribbon2: string;
  ribbon3: string;
}

const AURORA_WIDGET_PALETTES: Record<AuroraThemeId, AuroraPaletteHex> = {
  northern: {
    base: '#050914',
    ribbon1: '#2DE2A6',
    ribbon2: '#29C7E8',
    ribbon3: '#7B5CFF',
  },
  velvet: {
    base: '#080614',
    ribbon1: '#E040FB',
    ribbon2: '#5E60CE',
    ribbon3: '#2EC4B6',
  },
  dusk: {
    base: '#120810',
    ribbon1: '#FF9E44',
    ribbon2: '#FF4D8D',
    ribbon3: '#7C4DFF',
  },
  arctic: {
    base: '#040B16',
    ribbon1: '#3A86FF',
    ribbon2: '#72EFDD',
    ribbon3: '#80FFDB',
  },
  phosphor: {
    base: '#000000',
    ribbon1: '#39FF88',
    ribbon2: '#00E5A3',
    ribbon3: '#14B8A6',
  },
};

export function selectWidgetTrackers(trackers: Tracker[]): Tracker[] {
  const active = trackers
    .filter((t) => !t.archived)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const pinned = active.filter((t) => t.pinnedToWidget);
  const chosen = pinned.length > 0 ? pinned : active;
  return chosen.slice(0, MAX_WIDGET_TRACKERS);
}

/**
 * Builds the compact JSON snapshot shared with the SwiftUI Widget Extension
 * via App Group UserDefaults.
 */
export function buildWidgetSnapshot(
  trackers: Tracker[],
  entries: LogEntry[],
  settings: AppSettings,
  nowMs: number
): WidgetSnapshot {
  const dayKey = getEffectiveDayKey(nowMs, settings.rolloverHour);
  const dayRange = getDayRange(dayKey, settings.rolloverHour);
  const weekRange = getWeekRange(dayKey, settings.rolloverHour);

  const todayCounts = computeCountsByTracker(entries, dayRange);
  const weekCounts = computeCountsByTracker(entries, weekRange);

  const activeTrackers = trackers.filter((t) => !t.archived);
  const todayTotal = activeTrackers.reduce(
    (sum, tracker) => sum + (todayCounts[tracker.id] ?? 0),
    0
  );

  const buddyPhrases = resolveBuddyPhrases(settings.buddyNudges);
  const nudge = evaluateBuddyNudge(
    activeTrackers,
    todayCounts,
    weekCounts,
    buddyPhrases,
    0
  );

  const widgetTrackers = selectWidgetTrackers(activeTrackers).map((tracker) => ({
    id: tracker.id,
    name: tracker.name,
    unit: tracker.unit,
    symbol: tracker.symbol,
    color: tracker.color,
    count: todayCounts[tracker.id] ?? 0,
    softDailyCap: tracker.softDailyCap,
  }));

  return {
    version: 1,
    generatedAt: nowMs,
    dayKey,
    rolloverHour: settings.rolloverHour,
    todayTotal,
    nudgePhrase: nudge ? nudge.phrase : null,
    palette: AURORA_WIDGET_PALETTES[settings.auroraTheme] ?? AURORA_WIDGET_PALETTES.northern,
    trackers: widgetTrackers,
    buddyPhrases,
  };
}

/**
 * Idempotently converts queued widget +1 taps into LogEntry rows, dropping
 * duplicates (by UUID), invalid amounts, and references to removed trackers.
 */
export function reconcilePendingWidgetLogs(
  pendingLogs: PendingWidgetLog[],
  existingEntryIds: Set<string>,
  validTrackerIds: Set<string>
): LogEntry[] {
  const seen = new Set<string>(existingEntryIds);
  const accepted: LogEntry[] = [];

  for (const item of pendingLogs) {
    if (!item || typeof item.id !== 'string' || item.id.trim().length === 0) {
      continue;
    }
    if (seen.has(item.id)) {
      continue;
    }
    if (!validTrackerIds.has(item.trackerId)) {
      continue;
    }
    if (!Number.isFinite(item.timestamp) || !Number.isFinite(item.amount) || item.amount <= 0) {
      continue;
    }

    seen.add(item.id);
    accepted.push({
      id: item.id,
      trackerId: item.trackerId,
      timestamp: Math.round(item.timestamp),
      amount: Math.max(1, Math.round(item.amount)),
      note: null,
      source: 'widget',
      linkedTableEntryId: null,
    });
  }

  return accepted;
}
