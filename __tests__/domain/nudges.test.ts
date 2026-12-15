import { DEFAULT_BUDDY_NUDGES, evaluateBuddyNudge, resolveBuddyPhrases } from '../../src/domain/nudges';
import type { Tracker } from '../../src/domain/types';

function makeTracker(overrides: Partial<Tracker> = {}): Tracker {
  return {
    id: 't1',
    name: 'Beer',
    unit: 'pint',
    symbol: 'mug.fill',
    color: '#2DE2A6',
    softDailyCap: null,
    softWeeklyCap: null,
    pinnedToWidget: true,
    sortOrder: 0,
    archived: false,
    createdAt: 0,
    ...overrides,
  };
}

describe('nudges', () => {
  it('returns null when no soft caps are enabled', () => {
    expect(evaluateBuddyNudge([makeTracker()], { t1: 12 }, { t1: 50 }, [])).toBeNull();
  });

  it('returns null when counts are strictly below soft caps', () => {
    const t = makeTracker({ softDailyCap: 4, softWeeklyCap: 15 });
    expect(evaluateBuddyNudge([t], { t1: 3 }, { t1: 14 }, [])).toBeNull();
  });

  it('triggers a daily nudge at or above softDailyCap', () => {
    const t = makeTracker({ softDailyCap: 4 });
    const nudge = evaluateBuddyNudge([t], { t1: 4 }, { t1: 4 }, ['yo chill']);
    expect(nudge).toEqual({
      trackerId: 't1',
      trackerName: 'Beer',
      phrase: 'yo chill',
      reason: 'daily',
      current: 4,
      cap: 4,
    });
  });

  it('prioritizes daily cap over weekly cap', () => {
    const beer = makeTracker({ id: 'beer', name: 'Beer', softDailyCap: 3 });
    const snus = makeTracker({ id: 'snus', name: 'Snus', softWeeklyCap: 10, sortOrder: 1 });
    const nudge = evaluateBuddyNudge(
      [beer, snus],
      { beer: 3, snus: 2 },
      { beer: 3, snus: 20 },
      ['take a breather']
    );
    expect(nudge?.trackerId).toBe('beer');
    expect(nudge?.reason).toBe('daily');
  });

  it('triggers weekly nudge when only weekly cap is crossed', () => {
    const snus = makeTracker({ id: 'snus', name: 'Snus', softWeeklyCap: 10 });
    const nudge = evaluateBuddyNudge([snus], { snus: 2 }, { snus: 10 }, ['slow week?']);
    expect(nudge?.reason).toBe('weekly');
    expect(nudge?.phrase).toBe('slow week?');
  });

  it('falls back to default buddy lines if custom phrases are blank', () => {
    expect(resolveBuddyPhrases(['', '   '])).toEqual([...DEFAULT_BUDDY_NUDGES]);
    const t = makeTracker({ softDailyCap: 2 });
    const nudge = evaluateBuddyNudge([t], { t1: 2 }, { t1: 2 }, ['   ']);
    expect(DEFAULT_BUDDY_NUDGES).toContain(nudge?.phrase);
  });

  it('ignores archived trackers', () => {
    const t = makeTracker({ softDailyCap: 1, archived: true });
    expect(evaluateBuddyNudge([t], { t1: 99 }, { t1: 99 }, ['nope'])).toBeNull();
  });
});
