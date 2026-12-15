import {
  clampRolloverHour,
  formatDayKey,
  formatFriendlyDayLabel,
  formatPeriodLabel,
  getDayRange,
  getEffectiveDayKey,
  getMonthRange,
  getWeekRange,
  shiftDayKey,
} from '../../src/domain/rollover';

function localMs(year: number, month1: number, day: number, hour: number, minute = 0): number {
  return new Date(year, month1 - 1, day, hour, minute, 0, 0).getTime();
}

describe('rollover', () => {
  it('clamps rollover hours safely to 0..11', () => {
    expect(clampRolloverHour(-3)).toBe(0);
    expect(clampRolloverHour(4.9)).toBe(4);
    expect(clampRolloverHour(18)).toBe(11);
    expect(clampRolloverHour(Number.NaN)).toBe(4);
  });

  it('assigns 03:59 AM to previous effective day and 04:00 AM to new day', () => {
    expect(getEffectiveDayKey(localMs(2026, 12, 16, 3, 59), 4)).toBe('2026-12-15');
    expect(getEffectiveDayKey(localMs(2026, 12, 16, 4, 0), 4)).toBe('2026-12-16');
  });

  it('handles New Year night-owl rollover cleanly', () => {
    expect(getEffectiveDayKey(localMs(2027, 1, 1, 2, 30), 4)).toBe('2026-12-31');
    expect(getEffectiveDayKey(localMs(2027, 1, 1, 4, 0), 4)).toBe('2027-01-01');
  });

  it('supports strict midnight rollover when rolloverHour is 0', () => {
    expect(getEffectiveDayKey(localMs(2026, 12, 16, 0, 1), 0)).toBe('2026-12-16');
    expect(getEffectiveDayKey(localMs(2026, 12, 15, 23, 59), 0)).toBe('2026-12-15');
  });

  it('supports custom 6:00 AM rollover', () => {
    expect(getEffectiveDayKey(localMs(2026, 12, 16, 5, 59), 6)).toBe('2026-12-15');
    expect(getEffectiveDayKey(localMs(2026, 12, 16, 6, 0), 6)).toBe('2026-12-16');
  });

  it('shifts day keys accurately across leap years and month ends', () => {
    expect(shiftDayKey('2024-02-28', 1)).toBe('2024-02-29');
    expect(shiftDayKey('2024-02-29', 1)).toBe('2024-03-01');
    expect(shiftDayKey('2026-01-01', -1)).toBe('2025-12-31');
    expect(formatDayKey(2026, 0, 5)).toBe('2026-01-05');
  });

  it('computes day ranges [rollover, next rollover)', () => {
    const range = getDayRange('2026-12-15', 4);
    expect(range.startMs).toBe(localMs(2026, 12, 15, 4, 0));
    expect(range.endMs).toBe(localMs(2026, 12, 16, 4, 0));
  });

  it('computes Monday-Sunday week ranges including Sunday inputs', () => {
    // 2026-12-20 is Sunday -> week should be Mon 2026-12-14 .. Sun 2026-12-20
    const week = getWeekRange('2026-12-20', 4);
    expect(week.startDayKey).toBe('2026-12-14');
    expect(week.endDayKey).toBe('2026-12-20');
    expect(week.dayKeys).toHaveLength(7);
    expect(week.startMs).toBe(localMs(2026, 12, 14, 4, 0));
    expect(week.endMs).toBe(localMs(2026, 12, 21, 4, 0));
  });

  it('computes month ranges with exact day count', () => {
    const febLeap = getMonthRange(2024, 1, 4);
    expect(febLeap.dayKeys).toHaveLength(29);
    expect(febLeap.dayKeys[0]).toBe('2024-02-01');
    expect(febLeap.dayKeys[28]).toBe('2024-02-29');

    const dec = getMonthRange(2026, 11, 4);
    expect(dec.dayKeys).toHaveLength(31);
    expect(dec.endMs).toBe(localMs(2027, 1, 1, 4, 0));
  });

  it('formats friendly day and period labels', () => {
    expect(formatFriendlyDayLabel('2026-12-15', '2026-12-15')).toBe('Tonight');
    expect(formatFriendlyDayLabel('2026-12-14', '2026-12-15')).toBe('Last Night');
    expect(formatPeriodLabel('day', '2026-12-15', '2026-12-15', 4)).toBe('Today');
    expect(formatPeriodLabel('day', '2026-12-14', '2026-12-15', 4)).toBe('Yesterday');
    expect(formatPeriodLabel('week', '2026-12-15', '2026-12-15', 4)).toBe('This Week');
    expect(formatPeriodLabel('week', '2026-12-08', '2026-12-15', 4)).toBe('Last Week');
  });
});
