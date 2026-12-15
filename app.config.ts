import type { ConfigContext, ExpoConfig } from 'expo/config';
import pkg from './package.json';

const APP_GROUP_ID = 'group.com.boreal.app';
const BUNDLE_ID = 'com.boreal.app';

export default ({ config }: ConfigContext): ExpoConfig => {
  const version = pkg.version;
  const buildNumber = process.env.BOREAL_BUILD_NUMBER || '1';

  return {
    ...config,
    name: 'Boreal',
    slug: 'boreal',
    version,
    orientation: 'portrait',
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
        backgroundColor: '#050914',
      },
    },
    experiments: {
      typedRoutes: true,
    },
    plugins: [
      'expo-router',
      'expo-sqlite',
      'expo-localization',
      'expo-sharing',
      [
        'expo-splash-screen',
        {
          image: './assets/images/splash-icon.png',
          backgroundColor: '#050914',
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
