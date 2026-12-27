import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { backUpPlanner, restorePlanner } from '../../data/backupActions';
import { useAppState, useStore } from '../../data/StoreContext';
import { calendarGroups } from '../../domain/calendar';
import { setCharcoalInDark, setGoalTarget } from '../../domain/settings';
import type { GoalId } from '../../domain/types';
import { Icon } from '../../ui/Icon';
import { Card, Screen, Switch, shadow } from '../../ui/kit';
import { LinkRow, Section } from '../../ui/rows';
import { useTheme } from '../../ui/ThemeContext';
import { Txt } from '../../ui/Txt';

const GOALS: { id: GoalId; name: string }[] = [
  { id: 'gym', name: 'Gym' },
  { id: 'trading', name: 'Trading' },
  { id: 'cardio', name: 'Cardio' },
];

export default function Settings() {
  const t = useTheme();
  const s = useAppState();
  const store = useStore();
  const [goalsOpen, setGoalsOpen] = useState(false);

  return (
    <Screen>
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
              Switches when your iPhone does
            </Txt>
          </View>
          <Switch
            value={s.settings.charcoalInDark}
            label="Use the dark look when iPhone is in Dark Mode"
            onChange={(on) => store.update((st) => setCharcoalInDark(st, on))}
          />
        </View>
      </Card>

      <Section>More</Section>
      <View style={[styles.links, { backgroundColor: t.card }, shadow(t)]}>
        <LinkRow
          first
          label="Weekly goals"
          detail={GOALS.map((g) => `${g.name} ${s.goalTargets[g.id]}`).join(' · ')}
          onPress={() => setGoalsOpen((o) => !o)}
          expanded={goalsOpen}
        />
        {goalsOpen ? (
          <View style={{ paddingBottom: 8 }}>
            {GOALS.map((g) => (
              <View key={g.id} style={styles.stepRow}>
                <Txt size={15} color={t.ink} style={{ flex: 1 }}>
                  {g.name}
                </Txt>
                <StepButton label={`Fewer ${g.name}`} icon="minus" onPress={() => store.update((st) => setGoalTarget(st, g.id, st.goalTargets[g.id] - 1))} />
                <Txt kind="display" weight={600} size={22} color={t.ink} style={styles.stepValue}>
                  {s.goalTargets[g.id]}
                </Txt>
                <StepButton label={`More ${g.name}`} icon="plus" onPress={() => store.update((st) => setGoalTarget(st, g.id, st.goalTargets[g.id] + 1))} />
              </View>
            ))}
            <Txt size={12.5} color={t.muted}>
              Times per week, Monday to Sunday.
            </Txt>
          </View>
        ) : null}
        <LinkRow label="Routine blocks" detail="Mon – Sun" onPress={() => router.navigate('/routine')} />
        <LinkRow
          label="iPhone calendar"
          detail={s.calendar.imported ? `${calendarGroups(s).kept} events kept` : 'Not imported yet'}
          onPress={() => router.navigate('/calendar')}
        />
        <LinkRow label="Back up my data" detail="Save to Files" onPress={() => backUpPlanner(store)} />
        <LinkRow label="Restore from a backup" detail="Replaces your planner" onPress={() => restorePlanner(store)} />
      </View>
    </Screen>
  );
}

function StepButton({ label, icon, onPress }: { label: string; icon: 'minus' | 'plus'; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.step, { backgroundColor: t.fieldBg }]}>
      {icon === 'plus' ? (
        <Icon name="plus" size={18} color={t.ink} strokeWidth={2.4} />
      ) : (
        <View style={{ width: 14, height: 2.4, borderRadius: 2, backgroundColor: t.ink }} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  links: { borderRadius: 22, paddingHorizontal: 14 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  stepValue: { minWidth: 32, textAlign: 'center' },
  step: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
