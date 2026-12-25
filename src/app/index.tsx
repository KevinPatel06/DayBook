// DayBook's home: pick an app, or add anything without opening one.
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, type TextInputInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IPC } from '../../budget/shared/ipc';
import type { Expense, ExpenseCategory } from '../../budget/shared/types';
import { useBudget, useBudgetVersion } from '../budget/BudgetContext';
import { pushPlan } from '../data/calendarSync';
import { useStore } from '../data/StoreContext';
import { AddBox, Caught } from '../home/AddAnything';
import { APPS } from '../home/apps';
import { AppTiles } from '../home/AppTiles';
import { type AddKind, parseItem, splitText } from '../home/parse';
import { saveItems } from '../home/save';
import { toISODate } from '../lib/dates';
import { plural, shortDate, weekdayName } from '../lib/format';
import { Buddy } from '../ui/Buddy';
import { Icon } from '../ui/Icon';
import { useTheme } from '../ui/ThemeContext';
import { Txt } from '../ui/Txt';
import { useNow } from '../ui/useNow';

export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const store = useStore();
  const budget = useBudget();
  const version = useBudgetVersion();
  const today = toISODate(useNow());
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState('');
  /** Kinds the owner changed, by the item's text. */
  const [picks, setPicks] = useState<Record<string, AddKind>>({});
  const [savedLine, setSavedLine] = useState<string | null>(null);
  const typing = text.trim() !== '';

  const context = useMemo(() => {
    const empty = { today, categories: [], history: [], budgetOpen: budget.ok };
    if (!budget.ok || !typing) return empty;
    try {
      const expenses = budget.budget.call(IPC.LIST_EXPENSES, []) as Expense[];
      return {
        ...empty,
        categories: budget.budget.call(IPC.LIST_EXPENSE_CATEGORIES, []) as ExpenseCategory[],
        history: expenses.map((e) => ({ description: e.description, category_id: e.category_id })),
      };
    } catch (e) {
      console.warn('Budget lists failed', e);
      return empty;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version says when the lists may differ
  }, [budget, version, today, typing]);
  const items = useMemo(() => splitText(text).map((raw) => parseItem(raw, context, picks[raw])), [text, context, picks]);

  function save() {
    const done = saveItems(items, store, budget.ok ? budget.budget : null, new Date());
    for (const id of done.planIds) pushPlan(store, id).catch((e) => console.warn('Could not update the iPhone calendar', e));
    setText(done.left.join(', '));
    setPicks((p) => Object.fromEntries(Object.entries(p).filter(([raw]) => done.left.includes(raw))));
    setSavedLine(done.saved ? `Saved ${plural(done.saved, 'thing')}` : null);
    if (!done.left.length) input.current?.blur();
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={[styles.page, { paddingTop: insets.top + 10 }]}>
        <View style={styles.top}>
          <View style={styles.date}>
            <Txt kind="display" weight={700} size={30} accessibilityRole="header" style={{ letterSpacing: -0.6 }}>
              {weekdayName(today)}
            </Txt>
            <Txt size={15} weight={500} color={t.onBgMuted}>
              {shortDate(today)}
            </Txt>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="DayBook settings" onPress={() => router.push('/settings')} style={styles.settings}>
            <Icon name="sliders" size={22} color={t.onBgMuted} />
          </Pressable>
        </View>
        {items.length ? (
          <Caught items={items} onKind={(i, kind) => setPicks((p) => ({ ...p, [items[i].raw]: kind }))} />
        ) : (
          <>
            <View style={APPS.length <= 2 ? styles.hello : styles.helloSmall}>
              <Txt kind="display" weight={700} size={APPS.length <= 2 ? 34 : 28} style={{ letterSpacing: -1 }}>
                Where to?
              </Txt>
              <View style={APPS.length <= 2 ? styles.buddy : styles.buddySmall}>
                <Buddy size={APPS.length <= 2 ? 108 : 74} />
              </View>
            </View>
            <AppTiles apps={APPS} />
          </>
        )}
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: Math.max(insets.bottom, 14) }}>
        <AddBox
          text={text}
          onText={(next) => {
            setText(next);
            setSavedLine(null);
          }}
          ready={items.filter((i) => !i.problem).length}
          total={items.length}
          savedLine={savedLine}
          onSave={save}
          input={input}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 16 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  settings: { width: 44, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  hello: { height: 104, justifyContent: 'flex-end', paddingBottom: 20 },
  helloSmall: { height: 64, justifyContent: 'flex-end', paddingBottom: 12 },
  // The buddy stands behind the first tile and peeks over it.
  buddy: { position: 'absolute', right: 26, bottom: -26 },
  buddySmall: { position: 'absolute', right: 24, bottom: -18 },
});
