import {
  findOldestContiguousMilestoneIndex,
  parseMajorMinorPatch,
} from '../../scripts/resolve-milestone-patch';

describe('resolve-milestone-patch', () => {
  it('parses valid major.minor.patch versions', () => {
    expect(parseMajorMinorPatch('1.4.2')).toEqual({ major: 1, minor: 4, patch: 2 });
    expect(parseMajorMinorPatch('2.0.0-dev.1')).toEqual({ major: 2, minor: 0, patch: 0 });
    expect(parseMajorMinorPatch('invalid')).toBeNull();
  });

  it('finds the oldest contiguous commit matching major.minor', () => {
    expect(
      findOldestContiguousMilestoneIndex('1.4.0', ['1.4.2', '1.4.0', '1.3.9', '1.4.0'])
    ).toBe(1);
    expect(findOldestContiguousMilestoneIndex('2.0.0', ['2.0.0', '2.0.0'])).toBe(1);
    expect(findOldestContiguousMilestoneIndex('1.0.0', ['0.9.0'])).toBe(-1);
    expect(findOldestContiguousMilestoneIndex('1.0.0', [])).toBe(-1);
  });

  it('stops cleanly when an older commit is null or unparseable', () => {
    expect(
      findOldestContiguousMilestoneIndex('1.0.0', ['1.0.0', null, '1.0.0'])
    ).toBe(0);
  });
});
