import type { ConfigContext, ExpoConfig } from 'expo/config';

const BUNDLE_ID = 'com.kevinpatel.daybook';
/** Where DayBook leaves what its widgets show. Signing apps may rename it; patches/expo-widgets finds the new name. */
const APP_GROUP = `group.${BUNDLE_ID}`;

// Identity must stay stable across builds so each IPA installs over the last one and keeps its data.
// CI sets BUILD_NUMBER to the GitHub Actions run number.
interface Choice { name: string; value: string }
/** Something to pick by holding down on the widget. `own` choices are the owner's (src/widgets/sync.ts keeps them up to date). */
const pick = (param: string, title: string, values: Choice[], own: boolean) => ({
  title,
  parameters: { [param]: { title, type: 'enum', ...(own ? { dynamic: true } : {}), values, default: values[0].value } },
});
/** The choice until the owner makes one. iOS may show the value itself, so it's a word that reads well. */
const AUTOMATIC: Choice[] = [{ name: 'Automatic', value: 'Automatic' }];

interface WidgetOptions { contentMarginsDisabled?: boolean; configuration?: ReturnType<typeof pick> }
/** Home and lock screen widgets. Each one's code is the file named here, under src/widgets/. */
const widget = (name: string, displayName: string, description: string, supportedFamilies: string[], options: WidgetOptions = {}) => ({
  name,
  displayName,
  description,
  ios: { supportedFamilies, contentMarginsDisabled: false, initialLayout: `./src/widgets/${name}Widget.tsx`, ...options },
});

export const WIDGETS = [
  widget('AddAnything', 'Add anything', 'Opens ready to type. Lists what you wrote, and saves it.', ['systemMedium', 'systemLarge']),
  widget('NextUp', 'Next up', 'The next thing on your day.', ['systemSmall', 'accessoryRectangular', 'accessoryInline']),
  widget('RightNow', 'Right now', 'What this part of your day holds. Tick it off here.', ['systemSmall', 'systemMedium']),
  widget('NextDays', 'Next 7 days', 'Your plans and birthdays from today.', ['systemMedium', 'systemLarge']),
  widget('Month', 'Month', 'The month at a glance. Tap a day to open it.', ['systemLarge']),
  widget('Countdown', 'Countdown', 'Days until your next plan, or one you pick: hold down on the widget and tap Edit.', ['systemSmall', 'systemMedium', 'accessoryCircular'], {
    contentMarginsDisabled: true,
    configuration: pick('plan', 'Plan', AUTOMATIC, true),
  }),
  widget('Priorities', 'Priorities', 'Your open tasks. Tick them off here.', ['systemMedium', 'systemLarge']),
  widget('WeekGoals', 'Week goals', 'How your goals are going this week.', ['systemSmall', 'systemMedium']),
  widget('GoalRing', 'Goal', 'One week goal. Pick which: hold down on the widget and tap Edit.', ['accessoryCircular'], {
    configuration: pick('goal', 'Goal', [{ name: 'Gym', value: 'gym' }, { name: 'Cardio', value: 'cardio' }, { name: 'Trading', value: 'trading' }], false),
  }),
  widget('LeftToSpend', 'Left to spend', "How much of this month's budget is left.", ['systemSmall', 'systemMedium', 'accessoryCircular', 'accessoryRectangular']),
  widget('Envelopes', 'Envelopes', 'What is left in your categories. Pick one: hold down on the widget and tap Edit.', ['systemSmall', 'systemMedium', 'accessoryCircular'], {
    configuration: pick('category', 'Category', AUTOMATIC, true),
  }),
  widget('Bills', 'Bills and payday', 'What is due before you are paid next.', ['systemSmall', 'systemMedium', 'accessoryRectangular', 'accessoryCircular']),
  widget('SpendingCalendar', 'Spending calendar', 'The days you spent nothing, and the ones you did.', ['systemSmall', 'systemMedium']),
  widget('Savings', 'Savings', 'Your funds, a coin for every tenth. Pick one: hold down on the widget and tap Edit.', ['systemSmall', 'systemMedium'], {
    configuration: pick('fund', 'Fund', AUTOMATIC, true),
  }),
  widget('Plan', 'Plan', 'Opens Plan.', ['systemSmall', 'accessoryCircular'], { contentMarginsDisabled: true }),
  widget('Money', 'Money', 'Opens Money.', ['systemSmall', 'accessoryCircular'], { contentMarginsDisabled: true }),
];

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
    bundleIdentifier: BUNDLE_ID,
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
    ['expo-widgets', { groupIdentifier: APP_GROUP, bundleIdentifier: `${BUNDLE_ID}.widgets`, widgets: WIDGETS }],
    // The book's cover, edge to edge. The same in Dark Mode, which DayBook has its own switch for: this can't know it.
    ['expo-splash-screen', { image: './assets/launch.png', imageWidth: 170, backgroundColor: '#407B54' }],
    'expo-sharing',
    'expo-status-bar',
    'expo-router',
    'expo-font',
    '@react-native-community/datetimepicker',
  ],
});
