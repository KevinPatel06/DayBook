// DayBook's settings: the look, and each app's data in and out.
import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { useBudget } from '../budget/BudgetContext';
import { restoreBudget, shareBudget } from '../budget/files';
import { backUpPlanner, message, restorePlanner } from '../data/backupActions';
import { useAppState, useStore } from '../data/StoreContext';
import { setCharcoalInDark } from '../domain/settings';
import { BackLink, Card, Screen, Switch, shadow } from '../ui/kit';
import { LinkRow, Section } from '../ui/rows';
import { useTheme } from '../ui/ThemeContext';
import { Txt } from '../ui/Txt';
import { widgetsConnected } from '../widgets/sync';

export default function DayBookSettings() {
  const t = useTheme();
  const s = useAppState();
  const store = useStore();
  const state = useBudget();
  const budget = state.ok ? state.budget : null;

  async function backUpBudget() {
    if (!budget) return;
    try {
      await shareBudget(budget);
    } catch (e) {
      Alert.alert('Backup failed', message(e));
    }
  }

  function bringInBudget() {
    if (!budget) return;
    Alert.alert('Restore a budget backup?', 'Pick a backup file. It replaces everything in your budget. Your planner is not touched.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Choose a file',
        style: 'destructive',
        onPress: async () => {
          try {
            if ((await restoreBudget(budget)).ok) Alert.alert('Restored', 'Your budget is loaded.');
          } catch (e) {
            Alert.alert('Not restored', message(e));
          }
        },
      },
    ]);
  }

  return (
    <Screen tabBar={false}>
      <BackLink label="Home" onPress={() => router.back()} />
      <Txt kind="display" weight={700} size={28} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
        Settings
      </Txt>

      <Section>Look</Section>
      <Card>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Txt size={15} color={t.ink}>
              Dark look in Dark Mode
            </Txt>
            <Txt size={12.5} color={t.muted}>
              Home and Plan. Money has its own switch.
            </Txt>
          </View>
          <Switch
            value={s.settings.charcoalInDark}
            label="Use the dark look when iPhone is in Dark Mode"
            onChange={(on) => store.update((st) => setCharcoalInDark(st, on))}
          />
        </View>
      </Card>

      <Section>Notifications and widgets</Section>
      <View style={[styles.links, { backgroundColor: t.card }, shadow(t)]}>
        <LinkRow first label="Notifications" detail="Expenses, plans, birthdays" onPress={() => router.navigate('/notifications')} />
        <View style={[styles.widgets, { borderTopColor: t.line }]}>
          <Txt size={15} color={t.ink}>
            Widgets
          </Txt>
          <Txt size={13} color={t.muted}>
            {widgetsConnected()
              ? 'Home Screen: hold down, tap Edit, then Add Widget, and pick DayBook. Lock Screen: hold down, tap Customize. To pick what one shows, hold down on it.'
              : "They can't show your data in this install: the signing app left out the storage they share with DayBook. The Plan and Money buttons still work."}
          </Txt>
        </View>
      </View>

      <Section>Plan data</Section>
      <View style={[styles.links, { backgroundColor: t.card }, shadow(t)]}>
        <LinkRow first label="Back up" detail="Save to Files" onPress={() => backUpPlanner(store)} />
        <LinkRow label="Restore a backup" detail="Life Centralized too" onPress={() => restorePlanner(store)} />
      </View>

      <Section>Money data</Section>
      <View style={[styles.links, { backgroundColor: t.card }, shadow(t)]}>
        {budget ? (
          <>
            <LinkRow first label="Back up" detail="Save to Files" onPress={backUpBudget} />
            <LinkRow label="Restore a backup" detail="Finance Dashboard too" onPress={bringInBudget} />
          </>
        ) : (
          <Txt size={15} color={t.muted} style={{ paddingVertical: 16 }}>
            The budget couldn&apos;t open. Close DayBook fully and open it again.
          </Txt>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  links: { borderRadius: 22, paddingHorizontal: 14 },
  widgets: { borderTopWidth: 1, paddingVertical: 14, gap: 4 },
});
