import type { ConfigContext, ExpoConfig } from 'expo/config';

// Identity must stay stable across builds so each IPA installs over the last one and keeps its data.
// CI sets BUILD_NUMBER to the GitHub Actions run number.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'DayBook',
  slug: 'daybook',
  version: '0.1.0',
  scheme: 'daybook',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: 'com.kevinpatel.daybook',
    buildNumber: process.env.BUILD_NUMBER ?? '1',
    supportsTablet: false,
  },
  android: {
    adaptiveIcon: {
      backgroundColor: '#FBF7EF',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
    },
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    [
      'expo-calendar',
      {
        calendarPermission:
          'DayBook shows your calendar events next to your routine and adds your plans to a Centralized calendar.',
      },
    ],
    'expo-sqlite',
    // Reminders are set on the phone itself, so no push service or its sign-off is needed.
    ['expo-notifications', { enableRemoteNotifications: false }],
    'expo-sharing',
    'expo-status-bar',
    'expo-router',
    'expo-font',
    '@react-native-community/datetimepicker',
  ],
});
