import {
  buildWidgetSnapshot,
  reconcilePendingWidgetLogs,
  selectWidgetTrackers,
} from '../../src/domain/widgetSync';
import type { AppSettings, LogEntry, PendingWidgetLog, Tracker } from '../../src/domain/types';

function makeTracker(id: string, sortOrder: number, overrides: Partial<Tracker> = {}): Tracker {
  return {
    id,
    name: id.toUpperCase(),
    unit: 'unit',
    symbol: 'sparkles',
    color: '#2DE2A6',
    softDailyCap: null,
    softWeeklyCap: null,
    pinnedToWidget: false,
    sortOrder,
    archived: false,
    createdAt: 0,
    ...overrides,
  };
}

const settings: AppSettings = {
  auroraTheme: 'northern',
  rolloverHour: 4,
  defaultCurrency: 'EUR',
  buddyNudges: ['yo maybe u good for now'],
};

describe('widgetSync', () => {
  it('caps widget trackers at 4 and falls back to active trackers if none pinned', () => {
    const list = [
      makeTracker('t1', 0),
      makeTracker('t2', 1),
      makeTracker('t3', 2),
      makeTracker('t4', 3),
      makeTracker('t5', 4),
    ];
    expect(selectWidgetTrackers(list).map((t) => t.id)).toEqual(['t1', 't2', 't3', 't4']);

    const pinned = [
      makeTracker('t1', 0, { pinnedToWidget: false }),
      makeTracker('t2', 1, { pinnedToWidget: true }),
      makeTracker('t3', 2, { pinnedToWidget: true }),
    ];
    expect(selectWidgetTrackers(pinned).map((t) => t.id)).toEqual(['t2', 't3']);
  });

  it('builds a snapshot respecting 4am rollover and surfaces buddy nudge', () => {
    const beer = makeTracker('beer', 0, {
      name: 'Beer',
      pinnedToWidget: true,
      softDailyCap: 2,
    });
    const nowMs = new Date(2026, 11, 16, 1, 30, 0, 0).getTime(); // 1:30 AM -> dayKey 2026-12-15
    const entries: LogEntry[] = [
      {
        id: 'e1',
        trackerId: 'beer',
        timestamp: new Date(2026, 11, 15, 21, 0, 0, 0).getTime(),
        amount: 2,
        note: null,
        source: 'app',
        linkedTableEntryId: null,
      },
      {
        id: 'e-old',
        trackerId: 'beer',
        timestamp: new Date(2026, 11, 14, 21, 0, 0, 0).getTime(),
        amount: 5,
        note: null,
        source: 'app',
        linkedTableEntryId: null,
      },
    ];

    const snapshot = buildWidgetSnapshot([beer], entries, settings, nowMs);
    expect(snapshot.dayKey).toBe('2026-12-15');
    expect(snapshot.todayTotal).toBe(2);
    expect(snapshot.trackers[0].count).toBe(2);
    expect(snapshot.nudgePhrase).toBe('yo maybe u good for now');
    expect(snapshot.palette.ribbon1).toBe('#2DE2A6');
  });

  it('idempotently reconciles pending widget logs and drops invalid items', () => {
    const pending: PendingWidgetLog[] = [
      { id: 'dup-1', trackerId: 'beer', timestamp: 1000, amount: 1 },
      { id: 'new-1', trackerId: 'beer', timestamp: 2000, amount: 1 },
      { id: 'new-1', trackerId: 'beer', timestamp: 2000, amount: 1 }, // duplicate in same batch
      { id: 'bad-tracker', trackerId: 'ghost', timestamp: 3000, amount: 1 },
      { id: 'bad-amt', trackerId: 'beer', timestamp: 4000, amount: 0 },
    ];

    const accepted = reconcilePendingWidgetLogs(
      pending,
      new Set(['dup-1']),
      new Set(['beer'])
    );
    expect(accepted).toHaveLength(1);
    expect(accepted[0]).toMatchObject({
      id: 'new-1',
      trackerId: 'beer',
      timestamp: 2000,
      amount: 1,
      source: 'widget',
    });
  });
});
