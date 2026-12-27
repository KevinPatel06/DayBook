// A plan category: its name, color, and how many days ahead to be reminded. Also the same choice for birthdays.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppState, useStore } from '../../data/StoreContext';
import { CATEGORY_COLORS, type CategoryDraft, MAX_REMIND_DAYS, OTHER, cleanRemind, daysAhead, deleteCategory, nameProblem, remindLabel, saveCategory } from '../../domain/categories';
import { setReminders } from '../../domain/settings';
import type { CategoryColor } from '../../domain/types';
import { plural } from '../../lib/format';
import { Icon } from '../../ui/Icon';
import { Field, Label, PillButton, PrimaryButton, TYPING, useFinish } from '../../ui/kit';
import { planTint } from '../../ui/theme';
import { useTheme } from '../../ui/ThemeContext';
import { Txt } from '../../ui/Txt';

const USUAL_DAYS = [0, 1, 2, 3, 7, 14];
const COLOR_NAME: Record<CategoryColor, string> = { green: 'Green', amber: 'Orange', red: 'Red', pink: 'Pink', purple: 'Purple', blue: 'Blue', teal: 'Teal' };

export default function CategorySheet() {
  const t = useTheme();
  const s = useAppState();
  const store = useStore();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const all = s.settings.planCategories;
  const birthday = id === 'birthday';
  // As it was on opening: saving a new one or deleting this one mustn't change the sheet while it slides away.
  const [existing] = useState(() => all.find((c) => c.id === id));
  const named = !birthday && id !== OTHER;

  const [draft, setDraft] = useState<CategoryDraft>(() => {
    if (birthday) return { name: 'Birthdays', color: 'pink', remind: s.settings.birthdayRemind };
    if (existing) return { name: existing.name, color: existing.color, remind: existing.remind };
    // A color no other category has yet, if there is one.
    return { name: '', color: CATEGORY_COLORS.find((c) => !all.some((x) => x.color === c)) ?? 'green', remind: [1] };
  });
  const [custom, setCustom] = useState('');
  const finish = useFinish();
  const problem = named ? nameProblem(all, draft.name, existing?.id) : null;
  const customDays = /^\d{1,2}$/.test(custom.trim()) ? Number(custom) : null;
  const canAdd = customDays !== null && customDays <= MAX_REMIND_DAYS && !draft.remind.includes(customDays);
  const choices = [...new Set([...USUAL_DAYS, ...draft.remind])].sort((a, b) => a - b);

  const toggle = (days: number) =>
    setDraft((d) => ({ ...d, remind: cleanRemind(d.remind.includes(days) ? d.remind.filter((x) => x !== days) : [...d.remind, days]) }));

  function save() {
    finish(() => store.update((st) => (birthday ? setReminders(st, { birthdayRemind: draft.remind }) : saveCategory(st, draft, existing?.id).state)));
  }

  function remove() {
    if (!existing) return;
    const used = Object.values(s.plans).filter((p) => p.kind === existing.id).length;
    Alert.alert(`Delete ${existing.name}?`, used ? `${plural(used, 'plan')} in it will stay, under Other.` : 'No plans use it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => finish(() => store.update((st) => deleteCategory(st, existing.id))),
      },
    ]);
  }

  return (
    <ScrollView style={{ backgroundColor: t.card }} contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + 24 }]} {...TYPING}>
      <Txt kind="display" weight={600} size={24} color={t.ink} accessibilityRole="header">
        {existing || birthday ? draft.name || 'Category' : 'New category'}
      </Txt>

      {named ? (
        <View style={styles.fld}>
          <Label>Name</Label>
          <Field
            value={draft.name}
            onChangeText={(name) => setDraft((d) => ({ ...d, name }))}
            autoFocus={!existing}
            placeholder="Trip, Date night, Doctor"
            maxLength={24}
            returnKeyType="done"
            accessibilityLabel="Category name"
          />
          {problem && draft.name.trim() ? (
            <Txt size={13} weight={600} color={t.accentText}>
              {problem}
            </Txt>
          ) : null}
        </View>
      ) : null}

      {birthday ? null : (
        <View style={styles.fld}>
          <Label>Color</Label>
          <View style={styles.colors} accessibilityRole="radiogroup">
            {CATEGORY_COLORS.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="radio"
                accessibilityLabel={COLOR_NAME[c]}
                accessibilityState={{ checked: draft.color === c }}
                onPress={() => setDraft((d) => ({ ...d, color: c }))}
                style={styles.color}
              >
                <View style={[styles.swatch, { backgroundColor: planTint(c, t).dot }]}>{draft.color === c ? <Icon name="check" size={18} color={t.card} strokeWidth={3} /> : null}</View>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      <View style={styles.fld}>
        <Label>Remind me</Label>
        <View style={styles.wrap}>
          {choices.map((n) => (
            <PillButton key={n} label={n === 0 ? 'That day' : `${daysAhead(n)} before`} selected={draft.remind.includes(n)} onPress={() => toggle(n)} />
          ))}
        </View>
        <View style={styles.custom}>
          <Field
            value={custom}
            onChangeText={setCustom}
            keyboardType="number-pad"
            placeholder={`Another number of days, up to ${MAX_REMIND_DAYS}`}
            maxLength={2}
            accessibilityLabel="Another number of days before"
            style={{ flex: 1 }}
          />
          {canAdd ? (
            <PillButton
              label="Add"
              selected
              onPress={() => {
                toggle(customDays);
                setCustom('');
              }}
            />
          ) : null}
        </View>
        <Txt size={13} color={t.muted}>
          {remindLabel(draft.remind)}
          {s.settings.planReminders ? '' : '. Plan reminders are off right now.'}
        </Txt>
      </View>

      <PrimaryButton label="Save" disabled={!!problem} onPress={save} />
      {existing && named ? (
        <Pressable accessibilityRole="button" onPress={remove} style={({ pressed }) => [styles.delete, { opacity: pressed ? 0.6 : 1 }]}>
          <Txt size={15} weight={600} color={t.accentText}>
            Delete category
          </Txt>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: 20, paddingTop: 24, gap: 22 },
  fld: { gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  colors: { flexDirection: 'row', gap: 2, marginHorizontal: -4 },
  color: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  custom: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  delete: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
