import {
  formatAppVersionDisplay,
  resolveBuildNumber,
  resolveMarketingVersion,
} from '../../src/utils/version';

describe('version utils', () => {
  it('prefers explicit APP_VERSION override', () => {
    expect(
      resolveMarketingVersion('1.0.0', { APP_VERSION: '2.1.0', MILESTONE_PATCH: '9' })
    ).toBe('2.1.0');
  });

  it('uses max(basePatch, MILESTONE_PATCH) when MILESTONE_PATCH is provided', () => {
    expect(resolveMarketingVersion('1.0.0', { MILESTONE_PATCH: '3' })).toBe('1.0.3');
    expect(resolveMarketingVersion('1.0.5', { MILESTONE_PATCH: '2' })).toBe('1.0.5');
    expect(resolveMarketingVersion('1.0.0', { MILESTONE_PATCH: '0' })).toBe('1.0.0');
  });

  it('ignores invalid MILESTONE_PATCH values', () => {
    expect(resolveMarketingVersion('1.0.2', { MILESTONE_PATCH: '-1' })).toBe('1.0.2');
    expect(resolveMarketingVersion('1.0.2', { MILESTONE_PATCH: 'abc' })).toBe('1.0.2');
  });

  it('resolves numeric build number preferring BUILD_NUMBER over BOREAL_BUILD_NUMBER', () => {
    expect(resolveBuildNumber({ BUILD_NUMBER: '12', BOREAL_BUILD_NUMBER: '4' })).toBe('12');
    expect(resolveBuildNumber({ BOREAL_BUILD_NUMBER: '7' })).toBe('7');
    expect(resolveBuildNumber({ BUILD_NUMBER: 'invalid' })).toBe('1');
    expect(resolveBuildNumber({})).toBe('1');
  });

  it('formats version readout cleanly', () => {
    expect(formatAppVersionDisplay('1.0.3', '12')).toBe('v1.0.3 (build 12)');
  });
});
