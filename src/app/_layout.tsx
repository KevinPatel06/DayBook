import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { type Href, Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { type BudgetState, BudgetProvider } from '../budget/BudgetContext';
import { openBudget } from '../budget/openBudget';
import { bootState } from '../data/boot';
import { openAppDb } from '../data/openDb';
import { type Store, createStore } from '../data/store';
import { StoreProvider } from '../data/StoreContext';
import { startServices } from '../services';
import { FONT_ASSETS } from '../ui/fonts';
import { useTheme } from '../ui/ThemeContext';

// Widgets and reminders open straight into a screen; Home is always underneath to go back to.
export const unstable_settings = { anchor: 'index' };

// The launch picture stays until the first screen is drawn, then fades: no blank moment in between.
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 300, fade: true });

/** The planner still works when the budget can't be opened, so a failure here is kept, not thrown. */
function tryOpenBudget(): BudgetState {
  try {
    return { ok: true, budget: openBudget() };
  } catch (e) {
    console.warn('Budget did not open', e);
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts(FONT_ASSETS);
  const [data, setData] = useState<{ store: Store; budget: BudgetState } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const store = await createStore(await openAppDb());
        bootState(store, new Date());
        const budget = tryOpenBudget();
        if (alive) setData({ store, budget });
      } catch (e) {
        if (alive) setFailure(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const ready = !!failure || (fontsLoaded && !!data);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  useEffect(() => (ready && data ? startServices(data.store, data.budget) : undefined), [ready, data]);

  if (failure) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#E9EBEE' }}>
        <Text style={{ fontSize: 17, color: '#16181C' }}>DayBook couldn&apos;t open its data.</Text>
        <Text style={{ marginTop: 8, color: '#5B616B' }}>{failure}</Text>
      </View>
    );
  }
  if (!ready || !data) return null;

  return (
    <SafeAreaProvider>
      <StoreProvider store={data.store}>
        <BudgetProvider state={data.budget}>
          <AppStack />
        </BudgetProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

/** A tapped reminder opens the screen it's about. */
function useReminderTaps() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const href = response?.notification.request.content.data?.href;
    if (typeof href !== 'string') return;
    Notifications.clearLastNotificationResponse();
    router.navigate(href as Href);
  }, [response]);
}

function AppStack() {
  const t = useTheme();
  useReminderTaps();
  const sheet = {
    presentation: 'formSheet' as const,
    sheetGrabberVisible: true,
    sheetCornerRadius: 26,
    contentStyle: { backgroundColor: t.card },
  };
  return (
    <>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      {/* On iOS each screen sets its own clock and battery color. Left out, they follow the iPhone's Dark Mode, not DayBook's. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, statusBarStyle: t.dark ? 'light' : 'dark' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="add" options={{ ...sheet, sheetAllowedDetents: [1], contentStyle: { backgroundColor: t.bg } }} />
        <Stack.Screen name="planner" />
        <Stack.Screen name="money" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="category/[id]" options={{ ...sheet, sheetAllowedDetents: [1] }} />
        <Stack.Screen name="notes" />
        <Stack.Screen name="day/[date]" options={{ ...sheet, sheetAllowedDetents: [0.75, 1] }} />
        <Stack.Screen name="quick-add" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
        <Stack.Screen name="plan" options={{ ...sheet, sheetAllowedDetents: [1] }} />
        <Stack.Screen name="checkin/[date]" options={{ ...sheet, sheetAllowedDetents: [1] }} />
        <Stack.Screen name="task/[id]" options={{ ...sheet, sheetAllowedDetents: [1] }} />
        <Stack.Screen name="event/[key]" options={{ ...sheet, sheetAllowedDetents: 'fitToContents' }} />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="routine" />
        <Stack.Screen name="routine-item" options={{ ...sheet, sheetAllowedDetents: [1] }} />
      </Stack>
    </>
  );
}
