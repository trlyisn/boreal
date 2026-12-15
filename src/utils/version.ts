export interface VersionEnv {
  APP_VERSION?: string;
  MILESTONE_PATCH?: string;
  BUILD_NUMBER?: string;
  BOREAL_BUILD_NUMBER?: string;
}

export function resolveMarketingVersion(baseVersion: string, env: VersionEnv = {}): string {
  const override = env.APP_VERSION?.trim();
  if (override) {
    return override;
  }

  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(baseVersion.trim());
  if (!match) {
    return baseVersion;
  }

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const basePatch = Number(match[3]);

  const rawPatch = env.MILESTONE_PATCH?.trim();
  if (rawPatch !== undefined && rawPatch !== '') {
    const milestonePatch = Number(rawPatch);
    if (Number.isInteger(milestonePatch) && milestonePatch >= 0) {
      return `${major}.${minor}.${Math.max(basePatch, milestonePatch)}`;
    }
  }

  return baseVersion;
}

export function resolveBuildNumber(env: VersionEnv = {}): string {
  const raw = env.BUILD_NUMBER?.trim() || env.BOREAL_BUILD_NUMBER?.trim();
  if (raw && /^\d+$/.test(raw)) {
    return raw;
  }
  return '1';
}

export function formatAppVersionDisplay(version: string, buildNumber: string): string {
  return `v${version} (build ${buildNumber})`;
}
