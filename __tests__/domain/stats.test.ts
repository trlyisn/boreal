import { getWeekRange } from '../../src/domain/rollover';
import { computeCountsByTracker, computePeriodSummary } from '../../src/domain/stats';
import type { LogEntry, Tracker } from '../../src/domain/types';

function localMs(year: number, month1: number, day: number, hour: number, minute = 0): number {
  return new Date(year, month1 - 1, day, hour, minute, 0, 0).getTime();
}

const beer: Tracker = {
  id: 't-beer',
  name: 'Beer',
  unit: 'pint',
  symbol: 'mug.fill',
  color: '#2DE2A6',
  softDailyCap: 4,
  softWeeklyCap: null,
  pinnedToWidget: true,
  sortOrder: 0,
  archived: false,
  createdAt: 0,
};

const snus: Tracker = {
  id: 't-snus',
  name: 'Snus',
  unit: 'pouch',
  symbol: 'capsule.fill',
  color: '#29C7E8',
  softDailyCap: null,
  softWeeklyCap: null,
  pinnedToWidget: true,
  sortOrder: 1,
  archived: false,
  createdAt: 0,
};

describe('stats', () => {
  it('returns empty summaries when there are no logs', () => {
    const summary = computePeriodSummary([], [beer, snus], 'week', ['2026-12-14', '2026-12-15'], 4);
    expect(summary.totalCount).toBe(0);
    expect(summary.filteredEntries).toEqual([]);
    expect(summary.buckets).toHaveLength(2);
    expect(summary.trackerSummaries.every((s) => s.total === 0)).toBe(true);
  });

  it('buckets week entries accurately across the 4am rollover boundary', () => {
    const week = getWeekRange('2026-12-15', 4);
    const entries: LogEntry[] = [
      // Tuesday 2026-12-15 night at 01:30 AM Wed -> belongs to Tuesday (2026-12-15)
      {
        id: 'e1',
        trackerId: 't-beer',
        timestamp: localMs(2026, 12, 16, 1, 30),
        amount: 2,
        note: 'pub',
        source: 'app',
        linkedTableEntryId: null,
      },
      // Tuesday evening
      {
        id: 'e2',
        trackerId: 't-beer',
        timestamp: localMs(2026, 12, 15, 22, 0),
        amount: 1,
        note: null,
        source: 'mates',
        linkedTableEntryId: 'te-1',
      },
      // Wednesday 04:00 AM -> belongs to Wednesday (2026-12-16)
      {
        id: 'e3',
        trackerId: 't-snus',
        timestamp: localMs(2026, 12, 16, 4, 0),
        amount: 1,
        note: null,
        source: 'widget',
        linkedTableEntryId: null,
      },
      // Outside window (previous week)
      {
        id: 'e4',
        trackerId: 't-beer',
        timestamp: localMs(2026, 12, 10, 20, 0),
        amount: 5,
        note: null,
        source: 'app',
        linkedTableEntryId: null,
      },
    ];

    const summary = computePeriodSummary(entries, [beer, snus], 'week', week.dayKeys, 4);
    expect(summary.totalCount).toBe(4);
    expect(summary.filteredEntries.map((e) => e.id)).toEqual(['e3', 'e1', 'e2']);

    const tuesday = summary.buckets.find((b) => b.key === '2026-12-15');
    const wednesday = summary.buckets.find((b) => b.key === '2026-12-16');
    expect(tuesday?.total).toBe(3);
    expect(wednesday?.total).toBe(1);

    const beerSummary = summary.trackerSummaries.find((s) => s.tracker.id === 't-beer');
    expect(beerSummary?.total).toBe(3);
    expect(beerSummary?.dailyAvg).toBe(0.4);
    expect(beerSummary?.peakBucketKey).toBe('2026-12-15');
    expect(beerSummary?.peakCount).toBe(3);
  });

  it('builds 6 four-hour intraday buckets for day mode', () => {
    const entries: LogEntry[] = [
      {
        id: 'e1',
        trackerId: 't-beer',
        timestamp: localMs(2026, 12, 15, 4, 30),
        amount: 1,
        note: null,
        source: 'app',
        linkedTableEntryId: null,
      },
      {
        id: 'e2',
        trackerId: 't-beer',
        timestamp: localMs(2026, 12, 16, 2, 15),
        amount: 2,
        note: null,
        source: 'app',
        linkedTableEntryId: null,
      },
    ];

    const summary = computePeriodSummary(entries, [beer], 'day', ['2026-12-15'], 4);
    expect(summary.buckets).toHaveLength(6);
    expect(summary.buckets[0].label).toBe('04h');
    expect(summary.buckets[0].total).toBe(1);
    expect(summary.buckets[5].label).toBe('00h');
    expect(summary.buckets[5].total).toBe(2);
  });

  it('preserves counts for deleted/unknown trackers using a placeholder', () => {
    const entries: LogEntry[] = [
      {
        id: 'e1',
        trackerId: 'deleted-id',
        timestamp: localMs(2026, 12, 15, 19, 0),
        amount: 2,
        note: null,
        source: 'app',
        linkedTableEntryId: null,
      },
    ];

    const summary = computePeriodSummary(entries, [beer], 'day', ['2026-12-15'], 4);
    expect(summary.totalCount).toBe(2);
    expect(summary.trackerSummaries[0].tracker.id).toBe('deleted-id');
    expect(summary.trackerSummaries[0].tracker.archived).toBe(true);
  });

  it('computes counts by tracker inside a raw time range', () => {
    const entries: LogEntry[] = [
      {
        id: 'e1',
        trackerId: 't-beer',
        timestamp: 100,
        amount: 2,
        note: null,
        source: 'app',
        linkedTableEntryId: null,
      },
      {
        id: 'e2',
        trackerId: 't-beer',
        timestamp: 200,
        amount: 1,
        note: null,
        source: 'app',
        linkedTableEntryId: null,
      },
    ];
    expect(computeCountsByTracker(entries, { startMs: 100, endMs: 200 })).toEqual({
      't-beer': 2,
    });
  });
});
