import {
  getDayRange,
  getEffectiveDayKey,
  getShortWeekdayLabel,
  parseDayKey,
  TimeRange,
} from './rollover';
import type { LogEntry, Tracker } from './types';

export interface DailyBucket {
  key: string;
  label: string;
  total: number;
  byTracker: Record<string, number>;
}

export interface TrackerSummary {
  tracker: Tracker;
  total: number;
  dailyAvg: number;
  peakBucketKey: string | null;
  peakCount: number;
}

export interface PeriodSummary {
  totalCount: number;
  buckets: DailyBucket[];
  trackerSummaries: TrackerSummary[];
  filteredEntries: LogEntry[];
}

function makePlaceholderTracker(id: string): Tracker {
  return {
    id,
    name: 'Removed tracker',
    unit: 'unit',
    symbol: 'circle.fill',
    color: '#64748B',
    softDailyCap: null,
    softWeeklyCap: null,
    pinnedToWidget: false,
    sortOrder: Number.MAX_SAFE_INTEGER,
    archived: true,
    createdAt: 0,
  };
}

export function computeCountsByTracker(
  entries: LogEntry[],
  range: TimeRange
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.timestamp >= range.startMs && entry.timestamp < range.endMs) {
      counts[entry.trackerId] = (counts[entry.trackerId] ?? 0) + entry.amount;
    }
  }
  return counts;
}

/**
 * Computes aggregated statistics for a Day (6x 4-hour blocks), Week (7 days),
 * or Month (N days) window using night-owl rollover semantics.
 */
export function computePeriodSummary(
  entries: LogEntry[],
  trackers: Tracker[],
  mode: 'day' | 'week' | 'month',
  dayKeys: string[],
  rolloverHour: number
): PeriodSummary {
  if (dayKeys.length === 0) {
    return {
      totalCount: 0,
      buckets: [],
      trackerSummaries: [],
      filteredEntries: [],
    };
  }

  const startMs = getDayRange(dayKeys[0], rolloverHour).startMs;
  const endMs = getDayRange(dayKeys[dayKeys.length - 1], rolloverHour).endMs;

  const filteredEntries = entries
    .filter((e) => e.timestamp >= startMs && e.timestamp < endMs)
    .sort((a, b) => b.timestamp - a.timestamp);

  const buckets: DailyBucket[] =
    mode === 'day'
      ? buildIntraDayBuckets(dayKeys[0], startMs, rolloverHour)
      : dayKeys.map((dk) => ({
          key: dk,
          label: mode === 'week' ? getShortWeekdayLabel(dk) : String(parseDayKey(dk).day),
          total: 0,
          byTracker: {},
        }));

  const bucketIndex = new Map<string, DailyBucket>();
  for (const bucket of buckets) {
    bucketIndex.set(bucket.key, bucket);
  }

  const trackerTotals = new Map<string, number>();
  let totalCount = 0;

  for (const entry of filteredEntries) {
    totalCount += entry.amount;
    trackerTotals.set(
      entry.trackerId,
      (trackerTotals.get(entry.trackerId) ?? 0) + entry.amount
    );

    let bucketKey: string;
    if (mode === 'day') {
      const hoursSinceStart = Math.floor((entry.timestamp - startMs) / (3600 * 1000));
      const slotIndex = Math.max(0, Math.min(5, Math.floor(hoursSinceStart / 4)));
      bucketKey = buckets[slotIndex].key;
    } else {
      bucketKey = getEffectiveDayKey(entry.timestamp, rolloverHour);
    }

    const bucket = bucketIndex.get(bucketKey);
    if (bucket) {
      bucket.total += entry.amount;
      bucket.byTracker[entry.trackerId] =
        (bucket.byTracker[entry.trackerId] ?? 0) + entry.amount;
    }
  }

  const trackerMap = new Map<string, Tracker>();
  for (const t of trackers) {
    trackerMap.set(t.id, t);
  }
  for (const id of trackerTotals.keys()) {
    if (!trackerMap.has(id)) {
      trackerMap.set(id, makePlaceholderTracker(id));
    }
  }

  const numDays = Math.max(1, dayKeys.length);
  const trackerSummaries: TrackerSummary[] = [];

  for (const tracker of trackerMap.values()) {
    const total = trackerTotals.get(tracker.id) ?? 0;
    if (tracker.archived && total === 0) {
      continue;
    }
    let peakBucketKey: string | null = null;
    let peakCount = 0;
    for (const bucket of buckets) {
      const c = bucket.byTracker[tracker.id] ?? 0;
      if (c > peakCount) {
        peakCount = c;
        peakBucketKey = bucket.key;
      }
    }
    trackerSummaries.push({
      tracker,
      total,
      dailyAvg: Math.round((total / numDays) * 10) / 10,
      peakBucketKey,
      peakCount,
    });
  }

  trackerSummaries.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    return a.tracker.sortOrder - b.tracker.sortOrder;
  });

  return {
    totalCount,
    buckets,
    trackerSummaries,
    filteredEntries,
  };
}

function buildIntraDayBuckets(
  dayKey: string,
  startMs: number,
  rolloverHour: number
): DailyBucket[] {
  const buckets: DailyBucket[] = [];
  for (let slot = 0; slot < 6; slot += 1) {
    const hour = (rolloverHour + slot * 4) % 24;
    const label = `${String(hour).padStart(2, '0')}h`;
    buckets.push({
      key: `${dayKey}-slot-${slot}-${startMs}`,
      label,
      total: 0,
      byTracker: {},
    });
  }
  return buckets;
}
