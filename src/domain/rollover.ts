export interface TimeRange {
  startMs: number;
  endMs: number;
}

export interface WeekRange extends TimeRange {
  startDayKey: string;
  endDayKey: string;
  dayKeys: string[];
}

export interface MonthRange extends TimeRange {
  year: number;
  monthIndex0: number;
  dayKeys: string[];
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function clampRolloverHour(hour: number): number {
  if (!Number.isFinite(hour)) {
    return 4;
  }
  return Math.max(0, Math.min(11, Math.floor(hour)));
}

export function parseDayKey(dayKey: string): { year: number; monthIndex0: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) {
    throw new Error(`Invalid dayKey: "${dayKey}"`);
  }
  return {
    year: Number(match[1]),
    monthIndex0: Number(match[2]) - 1,
    day: Number(match[3]),
  };
}

export function formatDayKey(year: number, monthIndex0: number, day: number): string {
  return `${year}-${pad2(monthIndex0 + 1)}-${pad2(day)}`;
}

/**
 * Maps a unix millisecond timestamp to a night-owl effective YYYY-MM-DD key
 * using the device's local clock and configured rolloverHour (default 4:00 AM).
 */
export function getEffectiveDayKey(timestampMs: number, rolloverHour: number): string {
  const cutoff = clampRolloverHour(rolloverHour);
  const date = new Date(timestampMs);
  const localHour = date.getHours();

  let year = date.getFullYear();
  let monthIndex0 = date.getMonth();
  let day = date.getDate();

  if (localHour < cutoff) {
    const previous = new Date(year, monthIndex0, day - 1, 12, 0, 0, 0);
    year = previous.getFullYear();
    monthIndex0 = previous.getMonth();
    day = previous.getDate();
  }

  return formatDayKey(year, monthIndex0, day);
}

/**
 * Moves a YYYY-MM-DD key forward or backward by whole calendar days safely
 * across month/year/leap-year/DST boundaries.
 */
export function shiftDayKey(dayKey: string, deltaDays: number): string {
  const { year, monthIndex0, day } = parseDayKey(dayKey);
  const shifted = new Date(year, monthIndex0, day + deltaDays, 12, 0, 0, 0);
  return formatDayKey(shifted.getFullYear(), shifted.getMonth(), shifted.getDate());
}

/**
 * Returns the inclusive-start, exclusive-end local timestamp window
 * [dayKey @ rolloverHour, nextDay @ rolloverHour).
 */
export function getDayRange(dayKey: string, rolloverHour: number): TimeRange {
  const cutoff = clampRolloverHour(rolloverHour);
  const { year, monthIndex0, day } = parseDayKey(dayKey);
  const start = new Date(year, monthIndex0, day, cutoff, 0, 0, 0);
  const end = new Date(year, monthIndex0, day + 1, cutoff, 0, 0, 0);
  return { startMs: start.getTime(), endMs: end.getTime() };
}

/**
 * Returns the Monday–Sunday effective week containing `dayKey`.
 */
export function getWeekRange(dayKey: string, rolloverHour: number): WeekRange {
  const { year, monthIndex0, day } = parseDayKey(dayKey);
  const noon = new Date(year, monthIndex0, day, 12, 0, 0, 0);
  const jsWeekday = noon.getDay(); // 0 = Sun, 1 = Mon, ...
  const mondayOffset = jsWeekday === 0 ? -6 : 1 - jsWeekday;
  const startDayKey = shiftDayKey(dayKey, mondayOffset);

  const dayKeys: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    dayKeys.push(shiftDayKey(startDayKey, i));
  }
  const endDayKey = dayKeys[6];
  const startMs = getDayRange(startDayKey, rolloverHour).startMs;
  const endMs = getDayRange(endDayKey, rolloverHour).endMs;

  return { startDayKey, endDayKey, dayKeys, startMs, endMs };
}

/**
 * Returns the full effective calendar month window for (year, monthIndex0).
 */
export function getMonthRange(
  year: number,
  monthIndex0: number,
  rolloverHour: number
): MonthRange {
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const dayKeys: string[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    dayKeys.push(formatDayKey(year, monthIndex0, d));
  }
  const startMs = getDayRange(dayKeys[0], rolloverHour).startMs;
  const endMs = getDayRange(dayKeys[dayKeys.length - 1], rolloverHour).endMs;
  return { year, monthIndex0, dayKeys, startMs, endMs };
}

export function getShortWeekdayLabel(dayKey: string): string {
  const { year, monthIndex0, day } = parseDayKey(dayKey);
  const d = new Date(year, monthIndex0, day, 12, 0, 0, 0);
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()];
}

export function formatFriendlyDayLabel(
  dayKey: string,
  todayDayKey: string
): string {
  if (dayKey === todayDayKey) {
    return 'Tonight';
  }
  if (dayKey === shiftDayKey(todayDayKey, -1)) {
    return 'Last Night';
  }
  const { year, monthIndex0, day } = parseDayKey(dayKey);
  const d = new Date(year, monthIndex0, day, 12, 0, 0, 0);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatPeriodLabel(
  mode: 'day' | 'week' | 'month',
  anchorDayKey: string,
  todayDayKey: string,
  rolloverHour: number
): string {
  if (mode === 'day') {
    if (anchorDayKey === todayDayKey) return 'Today';
    if (anchorDayKey === shiftDayKey(todayDayKey, -1)) return 'Yesterday';
    const { year, monthIndex0, day } = parseDayKey(anchorDayKey);
    return new Date(year, monthIndex0, day, 12, 0, 0, 0).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  }

  if (mode === 'week') {
    const currentWeek = getWeekRange(todayDayKey, rolloverHour);
    const targetWeek = getWeekRange(anchorDayKey, rolloverHour);
    if (targetWeek.startDayKey === currentWeek.startDayKey) return 'This Week';
    if (targetWeek.startDayKey === shiftDayKey(currentWeek.startDayKey, -7)) return 'Last Week';
    const s = parseDayKey(targetWeek.startDayKey);
    const e = parseDayKey(targetWeek.endDayKey);
    const sDate = new Date(s.year, s.monthIndex0, s.day, 12, 0, 0, 0);
    const eDate = new Date(e.year, e.monthIndex0, e.day, 12, 0, 0, 0);
    const fmt = { month: 'short', day: 'numeric' } as const;
    return `${sDate.toLocaleDateString(undefined, fmt)} – ${eDate.toLocaleDateString(undefined, fmt)}`;
  }

  const { year, monthIndex0 } = parseDayKey(anchorDayKey);
  return new Date(year, monthIndex0, 1, 12, 0, 0, 0).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}
