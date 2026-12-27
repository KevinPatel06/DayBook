// The budget: its own screens, exactly as they were, shown inside DayBook. Its data lives on the app side (src/budget).
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useIsFocused, useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { getSettings } from '../../budget/core/repo';
import { IPC } from '../../budget/shared/ipc';
import { type PageServices, answerPage, pageCall } from '../budget/bridge';
import { useBudget } from '../budget/BudgetContext';
import { restoreBudget, shareBudget, shareCsv, shareText } from '../budget/files';
import type { OpenBudget } from '../budget/openBudget';
import { scheduleReminders } from '../budget/reminders';
import { toISODate } from '../lib/dates';
import { BackLink } from '../ui/kit';
import { useTheme } from '../ui/ThemeContext';
import { Txt } from '../ui/Txt';

/** The budget's page colors (budget/src/index.css), shown before the page paints. */
const PAGE = { light: '#EEE5D5', dark: '#1D1E1C' };
const page = require('../../assets/budget/index.html');

function buzz(kind: string): Promise<void> {
  if (kind === 'success') return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  if (kind === 'warning') return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  return Haptics.impactAsync(kind === 'select' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
}

export default function Money() {
  const state = useBudget();
  return state.ok ? <BudgetPage budget={state.budget} /> : <BudgetClosed error={state.error} />;
}

function BudgetPage({ budget }: { budget: OpenBudget }) {
  const navigation = useNavigation();
  const web = useRef<WebView<object>>(null);
  const [look, setLook] = useState<'light' | 'dark'>(() => (getSettings().theme === 'dark' ? 'dark' : 'light'));

  // The clock and battery follow the budget's own light or dark look.
  useLayoutEffect(() => navigation.setOptions({ statusBarStyle: look === 'dark' ? 'light' : 'dark' }), [navigation, look]);

  const services = useMemo<PageServices>(
    () => ({
      [IPC.DB_BACKUP]: () => shareBudget(budget),
      [IPC.DB_RESTORE]: () => restoreBudget(budget),
      [IPC.EXPORT_CSV]: shareCsv,
      [IPC.EXPORT_TEXT]: shareText,
      'app:copy': async (text: string) => {
        await Clipboard.setStringAsync(text);
      },
      // A missed buzz never matters.
      'app:haptic': (kind: string) => buzz(kind).catch(() => {}),
      'app:theme': (theme: string) => setLook(theme === 'dark' ? 'dark' : 'light'),
      'app:reminders': scheduleReminders,
      // Not back(): a widget can open Money on top of Plan.
      'app:home': () => router.dismissTo('/'),
      // Deeper in the budget, a swipe from the edge goes back one budget screen instead.
      'app:swipe-home': (on: boolean) => navigation.setOptions({ gestureEnabled: on }),
    }),
    [budget, navigation],
  );

  const refetch = () => web.current?.injectJavaScript(pageCall('event', 'finance:day-changed'));

  // Home gets this page ready before it's opened. If the budget changes meanwhile (an expense from Add
  // anything), have it fetch again; once it's on screen it makes the changes itself.
  const focused = useIsFocused();
  useEffect(() => (focused ? undefined : budget.subscribe(refetch)), [focused, budget]);

  // iOS keeps a sleeping app for days: on a new day, have the screens fetch again.
  useEffect(() => {
    let day = toISODate(new Date());
    const sub = AppState.addEventListener('change', (s) => {
      const today = toISODate(new Date());
      if (s !== 'active' || today === day) return;
      day = today;
      refetch();
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: PAGE[look] }}>
      <WebView<object>
        ref={web}
        source={page}
        originWhitelist={['*']}
        onMessage={(e) => void answerPage(e.nativeEvent.data, budget, services, (js) => web.current?.injectJavaScript(js))}
        onShouldStartLoadWithRequest={(r) => {
          if (!/^https?:/i.test(r.url)) return true;
          Linking.openURL(r.url).catch(() => {});
          return false;
        }}
        // iOS can stop a page to free memory; start it over rather than show a blank screen.
        onContentProcessDidTerminate={() => web.current?.reload()}
        style={styles.web}
        containerStyle={styles.web}
        // The page handles the notch, scrolling and zoom itself.
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        automaticallyAdjustsScrollIndicatorInsets={false}
        bounces={false}
        overScrollMode="never"
        keyboardDisplayRequiresUserAction={false}
        dataDetectorTypes="none"
        allowsLinkPreview={false}
        webviewDebuggingEnabled={__DEV__}
      />
    </View>
  );
}

function BudgetClosed({ error }: { error: string }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 14, paddingHorizontal: 16, gap: 12 }}>
      <BackLink label="Home" onPress={() => router.back()} />
      <Txt kind="display" weight={700} size={24}>
        The budget couldn&apos;t open
      </Txt>
      <Txt color={t.onBgMuted}>Nothing was changed or deleted. Close DayBook fully and open it again.</Txt>
      <Txt size={13} color={t.onBgMuted}>
        {error}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: 'transparent' } });
