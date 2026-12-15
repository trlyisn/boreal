import { bumpSemver } from '../../scripts/bump-version';

describe('bumpSemver', () => {
  it('bumps patch version', () => {
    expect(bumpSemver('1.0.0', 'patch')).toBe('1.0.1');
    expect(bumpSemver('1.2.9', 'patch')).toBe('1.2.10');
  });

  it('bumps minor version and resets patch', () => {
    expect(bumpSemver('1.2.3', 'minor')).toBe('1.3.0');
  });

  it('bumps major version and resets minor and patch', () => {
    expect(bumpSemver('1.4.8', 'major')).toBe('2.0.0');
  });

  it('strips prerelease/build metadata before bumping', () => {
    expect(bumpSemver('1.2.3-dev.4+build.9', 'patch')).toBe('1.2.4');
  });

  it('throws on invalid semver strings', () => {
    expect(() => bumpSemver('1.0', 'patch')).toThrow(/Invalid SemVer/);
    expect(() => bumpSemver('v1.0.0', 'patch')).toThrow(/Invalid SemVer/);
    expect(() => bumpSemver('01.0.0', 'patch')).toThrow(/Invalid SemVer/);
  });

  it('throws on unsupported bump types', () => {
    // @ts-expect-error testing invalid runtime argument
    expect(() => bumpSemver('1.0.0', 'alpha')).toThrow(/Unsupported bump type/);
  });
});
