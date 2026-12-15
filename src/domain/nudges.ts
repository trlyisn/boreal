import type { BuddyNudge, Tracker } from './types';

export const DEFAULT_BUDDY_NUDGES: readonly string[] = [
  'yo maybe u good for now',
  'water hits different right about now',
  'good vibe — maybe cruise here a bit',
  'solid pace, no rush on the next one',
];

export function resolveBuddyPhrases(customPhrases: string[]): string[] {
  const cleaned = customPhrases
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return cleaned.length > 0 ? cleaned : [...DEFAULT_BUDDY_NUDGES];
}

/**
 * Evaluates optional soft daily/weekly pace caps and returns a single
 * chill friend-style nudge when a cap is reached or exceeded.
 * Returns null if no caps are enabled or all caps are comfortably below threshold.
 */
export function evaluateBuddyNudge(
  trackers: Tracker[],
  todayCounts: Record<string, number>,
  weekCounts: Record<string, number>,
  customPhrases: string[],
  seed = 0
): BuddyNudge | null {
  const phrases = resolveBuddyPhrases(customPhrases);
  const activeTrackers = trackers
    .filter((t) => !t.archived)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const dailyCrossed: { tracker: Tracker; current: number; cap: number }[] = [];
  const weeklyCrossed: { tracker: Tracker; current: number; cap: number }[] = [];

  for (const tracker of activeTrackers) {
    const dayVal = todayCounts[tracker.id] ?? 0;
    const weekVal = weekCounts[tracker.id] ?? 0;

    if (tracker.softDailyCap !== null && tracker.softDailyCap > 0 && dayVal >= tracker.softDailyCap) {
      dailyCrossed.push({ tracker, current: dayVal, cap: tracker.softDailyCap });
    } else if (
      tracker.softWeeklyCap !== null &&
      tracker.softWeeklyCap > 0 &&
      weekVal >= tracker.softWeeklyCap
    ) {
      weeklyCrossed.push({ tracker, current: weekVal, cap: tracker.softWeeklyCap });
    }
  }

  const targetList = dailyCrossed.length > 0 ? dailyCrossed : weeklyCrossed;
  const reason: 'daily' | 'weekly' = dailyCrossed.length > 0 ? 'daily' : 'weekly';
  if (targetList.length === 0) {
    return null;
  }

  // Pick the tracker furthest past its soft cap (ratio descending)
  targetList.sort((a, b) => b.current / b.cap - a.current / a.cap);
  const chosen = targetList[0];
  const index = Math.abs(chosen.current + seed) % phrases.length;

  return {
    trackerId: chosen.tracker.id,
    trackerName: chosen.tracker.name,
    phrase: phrases[index],
    reason,
    current: chosen.current,
    cap: chosen.cap,
  };
}
