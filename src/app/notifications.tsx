// What DayBook reminds about, and when: expenses daily or weekly, and plans by category.
import { router } from 'expo-router';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, View } from 'react-native';

import { IPC } from '../../budget/shared/ipc';
import type { AppSettings } from '../../budget/shared/types';
import { useBudget, useBudgetVersion } from '../budget/BudgetContext';
import { useAppState, useStore } from '../data/StoreContext';
import { remindLabel } from '../domain/categories';
import { nextReminderLine, planReminders } from '../domain/planReminders';
import { setReminders } from '../domain/settings';
import { type NotifyState, canNotify, notifyState } from '../notify/permission';
import { BackLink, Card, PillButton, PrimaryButton, Screen, Segmented, Switch, shadow } from '../ui/kit';
import { LinkRow, Section } from '../ui/rows';
import { planTint } from '../ui/theme';
import { useTheme } from '../ui/ThemeContext';
import { TimeField } from '../ui/TimeField';
import { Txt } from '../ui/Txt';
import { useNow } from '../ui/useNow';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const BILL_DAYS = [1, 2, 3, 5, 7];
type LogEvery = 'off' | 'daily' | 'weekly';

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const toClock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export default function NotificationSettings() {
  const t = useTheme();
  return (
    <Screen tabBar={false}>
      <BackLink label="Settings" onPress={() => router.back()} />
      <Txt kind="display" weight={700} size={28} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
        Notifications
      </Txt>
      <Allowed />
      <Section>Money</Section>
      <MoneyReminders />
      <Section>Plan</Section>
      <PlanReminders />
      <Txt size={13} color={t.onBgMuted} style={{ marginHorizontal: 4 }}>
        Changes are saved right away.
      </Txt>
    </Screen>
  );
}

/** Shown only while iOS isn't letting DayBook notify. */
function Allowed() {
  const t = useTheme();
  const [state, setState] = useState<NotifyState>('on');
  useEffect(() => {
    const look = () => notifyState().then(setState, () => {});
    look();
    // Coming back from iPhone Settings, it may have changed.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && look());
    return () => sub.remove();
  }, []);
  if (state === 'on') return null;
  return (
    <Card>
      <Txt size={15} weight={600} color={t.ink}>
        {state === 'off' ? 'Notifications are off for DayBook' : 'DayBook needs your OK to notify you'}
      </Txt>
      <PrimaryButton
        label={state === 'off' ? 'Open iPhone Settings' : 'Allow notifications'}
        onPress={() => (state === 'off' ? Linking.openSettings() : canNotify().then((ok) => setState(ok ? 'on' : 'off'), () => {}))}
      />
    </Card>
  );
}

function MoneyReminders() {
  const t = useTheme();
  const state = useBudget();
  const version = useBudgetVersion();
  const s = useMemo(
    () => (state.ok ? (state.budget.call(IPC.GET_SETTINGS, []) as AppSettings) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version says when the settings may differ
    [state, version],
  );
  if (!state.ok || !s) return <Card><Txt size={15} color={t.muted}>The budget couldn&apos;t open.</Txt></Card>;
  const set = (patch: Partial<AppSettings>) => state.budget.call(IPC.UPDATE_SETTINGS, [patch]);
  const every: LogEvery = s.notify_daily_log ? s.notify_log_every : 'off';

  return (
    <Card>
      <ToggleRow label="Money reminders" value={s.notify_enabled} onChange={(on) => set({ notify_enabled: on })} />
      {s.notify_enabled ? (
        <>
          <Block title="Put in expenses" note={every === 'off' ? undefined : 'A tap opens Add anything, ready to type.'}>
            <Segmented<LogEvery>
              options={[
                { id: 'off', label: 'Off' },
                { id: 'daily', label: 'Daily' },
                { id: 'weekly', label: 'Weekly' },
              ]}
              value={every}
              onChange={(v) => set(v === 'off' ? { notify_daily_log: false } : { notify_daily_log: true, notify_log_every: v })}
            />
            {every === 'weekly' ? (
              <View style={styles.days}>
                {WEEKDAYS.map((name, i) => (
                  <PillButton key={name} label={name[0]} accessibilityLabel={name} selected={s.notify_log_weekday === i} onPress={() => set({ notify_log_weekday: i })} style={styles.day} />
                ))}
              </View>
            ) : null}
            {every === 'off' ? null : (
              <>
                <TimeField label={every === 'weekly' ? `${WEEKDAYS[s.notify_log_weekday]} at` : 'Every day at'} value={toMinutes(s.notify_daily_time)} onChange={(m) => set({ notify_daily_time: toClock(m) })} />
                <ToggleRow label="Skip it if I already logged that day" value={s.notify_log_skip} onChange={(on) => set({ notify_log_skip: on })} />
              </>
            )}
          </Block>
          <Block title="Bills, before they're due">
            <View style={styles.wrap}>
              {BILL_DAYS.map((n) => (
                <PillButton key={n} label={n === 1 ? '1 day' : `${n} days`} selected={s.notify_bill_lead_days === n} onPress={() => set({ notify_bill_lead_days: n })} />
              ))}
            </View>
          </Block>
          <Block title="Also tell me about" note="Bills, payday and over budget are checked when you open DayBook.">
            <ToggleRow label="Payday" value={s.notify_paycheck} onChange={(on) => set({ notify_paycheck: on })} />
            <ToggleRow label="Over budget" value={s.notify_budget} onChange={(on) => set({ notify_budget: on })} />
            <ToggleRow label="New month, on the 1st" value={s.notify_new_month} onChange={(on) => set({ notify_new_month: on })} />
            <ToggleRow label="Weekly report, on Monday" value={s.notify_weekly_report} onChange={(on) => set({ notify_weekly_report: on })} />
          </Block>
        </>
      ) : null}
    </Card>
  );
}

function PlanReminders() {
  const t = useTheme();
  const s = useAppState();
  const store = useStore();
  const now = useNow();
  const { planReminders: on, planRemindAt, planCategories, birthdayRemind } = s.settings;
  const next = useMemo(() => nextReminderLine(planReminders(s, now), now), [s, now]);
  const open = (id: string) => router.navigate({ pathname: '/category/[id]', params: { id } });
  return (
    <>
      <Card>
        <ToggleRow label="Plan reminders" value={on} onChange={(v) => store.update((st) => setReminders(st, { planReminders: v }))} />
        {on ? <TimeField label="Remind me at" value={planRemindAt} onChange={(m) => store.update((st) => setReminders(st, { planRemindAt: m }))} /> : null}
        {on ? (
          <Txt size={13} color={t.muted}>
            {next ?? 'Nothing to remind you about yet.'}
          </Txt>
        ) : null}
      </Card>
      <View style={[styles.links, { backgroundColor: t.card }, shadow(t)]}>
        {planCategories.map((c, i) => (
          <LinkRow key={c.id} first={i === 0} dot={planTint(c.color, t).dot} label={c.name} detail={on ? remindLabel(c.remind) : undefined} onPress={() => open(c.id)} />
        ))}
        <LinkRow dot={planTint('pink', t).dot} label="Birthdays" detail={on ? remindLabel(birthdayRemind) : undefined} onPress={() => open('birthday')} />
        <Pressable accessibilityRole="button" onPress={() => open('new')} style={({ pressed }) => [styles.add, { borderTopColor: t.line, opacity: pressed ? 0.6 : 1 }]}>
          <Txt size={15} weight={600} color={t.accentText}>
            Add a category
          </Txt>
        </Pressable>
      </View>
    </>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (on: boolean) => void }) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <Txt size={15} color={t.ink} style={{ flex: 1 }}>
        {label}
      </Txt>
      <Switch value={value} label={label} onChange={onChange} />
    </View>
  );
}

function Block({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={[styles.block, { borderTopColor: t.line }]}>
      <Txt size={15} weight={600} color={t.ink}>
        {title}
      </Txt>
      {children}
      {note ? (
        <Txt size={13} color={t.muted}>
          {note}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  block: { borderTopWidth: 1, paddingTop: 14, gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, paddingHorizontal: 0 },
  links: { borderRadius: 22, paddingHorizontal: 14 },
  add: { minHeight: 52, justifyContent: 'center', borderTopWidth: 1 },
});
