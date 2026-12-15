import type { ConfigContext, ExpoConfig } from 'expo/config';
import pkg from './package.json';

const APP_GROUP_ID = 'group.com.boreal.app';
const BUNDLE_ID = 'com.boreal.app';

function resolveMarketingVersion(baseVersion: string): string {
  const override = process.env.APP_VERSION?.trim();
  if (override) {
    return override;
  }
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(baseVersion.trim());
  if (!match) {
    return baseVersion;
  }
  const rawPatch = process.env.MILESTONE_PATCH?.trim();
  if (rawPatch !== undefined && rawPatch !== '') {
    const milestonePatch = Number(rawPatch);
    if (Number.isInteger(milestonePatch) && milestonePatch >= 0) {
      return `${match[1]}.${match[2]}.${Math.max(Number(match[3]), milestonePatch)}`;
    }
  }
  return baseVersion;
}

function resolveBuildNumber(): string {
  const raw = process.env.BUILD_NUMBER?.trim() || process.env.BOREAL_BUILD_NUMBER?.trim();
  return raw && /^\d+$/.test(raw) ? raw : '1';
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const version = resolveMarketingVersion(pkg.version);
  const buildNumber = resolveBuildNumber();

  return {
    ...config,
    name: 'Boreal',
    slug: 'boreal',
    version,
    orientation: 'default',
    scheme: 'boreal',
    userInterfaceStyle: 'dark',
    icon: './assets/images/icon.png',
    ios: {
      supportsTablet: false,
      bundleIdentifier: BUNDLE_ID,
      buildNumber,
      userInterfaceStyle: 'dark',
      entitlements: {
        'com.apple.security.application-groups': [APP_GROUP_ID],
      },
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        CADisableMinimumFrameDurationOnPhone: true,
      },
    },
    android: {
      package: BUNDLE_ID,
      adaptiveIcon: {
        foregroundImage: './assets/images/icon.png',
        backgroundColor: '#05050A',
      },
    },
    experiments: {
      typedRoutes: true,
    },
    plugins: [
      'expo-router',
      'expo-font',
      'expo-sqlite',
      'expo-localization',
      'expo-sharing',
      [
        'expo-splash-screen',
        {
          image: './assets/images/splash-icon.png',
          backgroundColor: '#000000',
          imageWidth: 180,
          resizeMode: 'contain',
        },
      ],
      [
        'expo-build-properties',
        {
          ios: {
            deploymentTarget: '18.0',
          },
        },
      ],
      '@bacons/apple-targets',
      './plugins/withWidgetVersionSync',
    ],
    extra: {
      buildNumber,
      appGroupId: APP_GROUP_ID,
    },
  };
};
