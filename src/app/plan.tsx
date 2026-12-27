// Add a plan / edit a plan (spec §4 Add a plan). Opens as a sheet.
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { pushPlan, removePlanEvent } from '../data/calendarSync';
import { useAppState, useStore } from '../data/StoreContext';
import { OTHER, categoryOf, pickable, remindLabel } from '../domain/categories';
import {
  PLAN_ALERTS,
  type PlanDraft,
  canSavePlan,
  deletePlan,
  draftFromPlan,
  moveToDay,
  newDraft,
  pickDay,
  pickKind,
  planWindow,
  savePlan,
  typeTitle,
} from '../domain/plans';
import type { BlockId, Minutes, When } from '../domain/types';
import { addDays, daysBetween, toISODate, weekStartOf } from '../lib/dates';
import { BLOCK_NAME, clockAmPm, dateSpan, weekRange, weekdayLetter, whenLabel } from '../lib/format';
import { Icon } from '../ui/Icon';
import { Field, Label, PillButton, PrimaryButton, Switch, TYPING, useFinish } from '../ui/kit';
import { useTheme } from '../ui/ThemeContext';
import { Txt } from '../ui/Txt';

const BLOCKS: BlockId[] = ['morning', 'afternoon', 'evening'];
const toDate = (m: Minutes) => new Date(2000, 0, 1, Math.floor(m / 60), m % 60);
const toMinutes = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** A reminder tapped while another plan is open swaps this sheet to its plan, so each one starts afresh. */
export default function PlanSheet() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <PlanForm key={id ?? 'new'} />;
}

function PlanForm() {
  const t = useTheme();
  const s = useAppState();
  const store = useStore();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; date?: string; title?: string; fromNoteId?: string }>();
  const today = toISODate(new Date());
  // As it was on opening: deleting it mustn't turn this into "New plan" while the sheet slides away.
  const [editing] = useState(() => (params.id ? store.getState().plans[params.id] : undefined));
  const finish = useFinish();
  const window = planWindow(today);
  const categories = s.settings.planCategories;

  const [draft, setDraft] = useState<PlanDraft>(() => {
    if (editing) return draftFromPlan(editing);
    const start = params.date && params.date >= today ? params.date : today;
    return { ...newDraft(start, params.title ?? ''), ...(params.fromNoteId ? { fromNoteId: params.fromNoteId } : {}) };
  });
  // Opened from a day, that day was chosen on purpose, and tapping a later one makes the plan run until then.
  const [dayPicked, setDayPicked] = useState(!!params.date && !editing);
  const [offset, setOffset] = useState(() => Math.max(0, Math.floor(daysBetween(window.first, weekStartOf(draft.date)) / 7)));
  const [panelOpen, setPanelOpen] = useState(draft.when !== null && draft.when.kind !== 'block');

  // Back from making a category: the plan gets it right away.
  const before = useRef<string[] | null>(null);
  const newCategory = () => {
    before.current = categories.map((c) => c.id);
    router.navigate('/category/new');
  };
  useFocusEffect(
    useCallback(() => {
      const made = before.current ? categories.find((c) => !before.current?.includes(c.id)) : undefined;
      if (made) setDraft((d) => pickKind(d, made.id));
      if (made) before.current = null;
    }, [categories]),
  );

  const category = categoryOf(categories, draft.kind);
  const weekStart = addDays(window.first, offset * 7);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const multiDay = draft.endDate > draft.date;
  const timed = draft.when && draft.when.kind !== 'block' ? draft.when : null;
  const update = (patch: Partial<PlanDraft>) => setDraft((d) => ({ ...d, ...patch }));

  function openClock() {
    if (!timed) update({ when: { kind: 'at', time: 20 * 60 } });
    setPanelOpen((open) => !open || !timed);
  }

  function setMode(mode: 'at' | 'range') {
    const start = timed ? (timed.kind === 'at' ? timed.time : timed.start) : 20 * 60;
    const when: When = mode === 'at' ? { kind: 'at', time: start } : { kind: 'range', start, end: Math.min(start + 120, 23 * 60 + 55) };
    update({ when });
  }

  function save() {
    finish(() => {
      let savedId = '';
      store.update((st) => {
        const saved = savePlan(st, draft, new Date(), editing?.id);
        savedId = saved.id;
        return saved.state;
      });
      pushPlan(store, savedId).catch((e) => console.warn('Could not update the iPhone calendar', e));
    });
  }

  function remove() {
    if (!editing) return;
    Alert.alert('Delete this plan?', draft.addToCalendar ? 'It will also be removed from your iPhone calendar.' : undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          finish(() => {
            // Asked for now, not when the sheet opened: its event may have been made since.
            const eventId = store.getState().plans[editing.id]?.calendarEventId;
            store.update((st) => deletePlan(st, editing.id));
            if (eventId) removePlanEvent(eventId).catch((e) => console.warn('Could not remove the iPhone event', e));
          }),
      },
    ]);
  }

  if (params.id && !editing) {
    return (
      <View style={[styles.sheet, { backgroundColor: t.card }]}>
        <Txt size={16} color={t.ink}>
          This plan is gone.
        </Txt>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: t.card }}
      contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}
      {...TYPING}
    >
      <Txt kind="display" weight={600} size={24} color={t.ink} accessibilityRole="header">
        {editing ? 'Edit plan' : 'New plan'}
      </Txt>

      <View style={styles.fld}>
        <Label>What&apos;s the plan?</Label>
        <View style={styles.wrap}>
          {pickable(categories).map((c) => (
            <PillButton key={c.id} label={c.name} selected={draft.kind === c.id} onPress={() => setDraft((d) => pickKind(d, c.id))} style={styles.kind} />
          ))}
          <PillButton icon="plus" label="New" accessibilityLabel="New category" onPress={newCategory} style={styles.kind} />
        </View>
        <Field
          value={draft.title}
          onChangeText={(text) => setDraft((d) => typeTitle(d, text))}
          placeholder={category.id === OTHER ? 'Name it: who or what' : 'Name it: who or what (optional)'}
          returnKeyType="done"
          accessibilityLabel="Plan name"
        />
        {s.settings.planReminders ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reminder for ${category.name}: ${remindLabel(category.remind)}. Change it.`}
            onPress={() => router.navigate({ pathname: '/category/[id]', params: { id: category.id } })}
            hitSlop={8}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Txt size={13} color={t.muted}>
              {category.name}: {remindLabel(category.remind).toLowerCase()} ·{' '}
              <Txt size={13} weight={600} color={t.accentText}>
                Change
              </Txt>
            </Txt>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.fld}>
        <Label>{multiDay ? 'Days' : 'Day'}</Label>
        <View style={styles.miniNav}>
          <RoundButton icon="left" label="Previous week" disabled={offset === 0} onPress={() => setOffset((o) => o - 1)} />
          <Txt size={14} weight={600} color={t.ink}>
            {weekRange(weekStart)}
          </Txt>
          <RoundButton icon="right" label="Next week" disabled={offset >= 8} onPress={() => setOffset((o) => o + 1)} />
        </View>
        <View style={styles.days7}>
          {days.map((d) => {
            const end = d === draft.date || d === draft.endDate;
            const between = d > draft.date && d < draft.endDate;
            const disabled = d < today || d > window.last;
            const bg = end ? t.accent : between ? t.sortBg : t.fieldBg;
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityState={{ selected: end || between, disabled }}
                accessibilityLabel={d}
                disabled={disabled}
                onPress={() => {
                  setDraft((x) => (dayPicked ? pickDay(x, d) : moveToDay(x, d)));
                  setDayPicked(true);
                }}
                style={[styles.day, { backgroundColor: bg, opacity: disabled ? 0.35 : 1 }, between && { borderWidth: 1.5, borderColor: t.sortLine }]}
              >
                <Txt size={10.5} weight={600} color={end ? t.ringInk : between ? t.sortInk : t.muted}>
                  {weekdayLetter(d)}
                </Txt>
                <Txt kind="display" weight={600} size={17} color={end ? t.ringInk : between ? t.sortInk : t.ink}>
                  {Number(d.slice(8))}
                </Txt>
              </Pressable>
            );
          })}
        </View>
        <Txt size={12.5} color={t.muted}>
          {multiDay
            ? `${dateSpan(draft.date, draft.endDate)} · ${daysBetween(draft.date, draft.endDate) + 1} days. Tap a day to start over.`
            : dayPicked
              ? 'Going for a few days? Tap the last day too.'
              : 'Tap a day. For a few days, tap the last one after it.'}
        </Txt>
      </View>

      <View style={styles.fld}>
        <Label>{multiDay ? 'Starts' : 'When'}</Label>
        <View style={styles.three}>
          {BLOCKS.map((b) => (
            <PillButton
              key={b}
              label={BLOCK_NAME[b]}
              selected={draft.when?.kind === 'block' && draft.when.block === b}
              onPress={() => {
                update({ when: { kind: 'block', block: b } });
                setPanelOpen(false);
              }}
              style={{ flex: 1 }}
            />
          ))}
        </View>
        <PillButton icon="clock" label={timed ? whenLabel(timed) : 'Pick a time'} selected={!!timed} onPress={openClock} />
        {panelOpen && timed ? (
          <View style={[styles.timebox, { backgroundColor: t.fieldBg }]}>
            <View style={[styles.seg, { backgroundColor: t.card }]}>
              {(['at', 'range'] as const).map((mode) => {
                const on = timed.kind === mode;
                return (
                  <Pressable
                    key={mode}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => setMode(mode)}
                    style={[styles.segBtn, on && { backgroundColor: t.accent }]}
                  >
                    <Txt size={14} weight={600} color={on ? t.ringInk : t.muted}>
                      {mode === 'at' ? 'At a time' : 'From – to'}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
            {timed.kind === 'at' ? (
              <Wheel label="At" value={timed.time} onChange={(time) => update({ when: { kind: 'at', time } })} dark={t.dark} />
            ) : (
              <>
                <Wheel label="From" value={timed.start} onChange={(start) => update({ when: { ...timed, start } })} dark={t.dark} />
                <Wheel label={multiDay ? 'To, on the last day' : 'To'} value={timed.end} onChange={(end) => update({ when: { ...timed, end } })} dark={t.dark} />
                {timed.end <= timed.start && !multiDay ? (
                  <Txt size={12.5} color={t.muted}>
                    The end needs to be after {clockAmPm(timed.start)}.
                  </Txt>
                ) : null}
              </>
            )}
          </View>
        ) : null}
      </View>

      <View style={styles.row}>
        <Txt size={15} color={t.ink} style={{ flex: 1 }}>
          Also add to iPhone calendar
        </Txt>
        <Switch value={draft.addToCalendar} label="Also add to iPhone calendar" onChange={(addToCalendar) => update({ addToCalendar })} />
      </View>

      {draft.addToCalendar ? (
        <View style={styles.fld}>
          <Label>{multiDay ? 'Alert at 9 AM (from the first day)' : 'Alert at 9 AM'}</Label>
          <View style={styles.grid2}>
            {PLAN_ALERTS.map((a) => (
              <PillButton
                key={a.label}
                label={a.label}
                accessibilityLabel={a.id ? `Alert at 9 AM, ${a.label.toLowerCase()}` : 'No alert'}
                selected={draft.alert === a.id}
                onPress={() => update({ alert: a.id })}
                style={styles.half}
              />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.fld}>
        <Label>Note</Label>
        <Field value={draft.note} onChangeText={(note) => update({ note })} placeholder="Bring snacks, who's coming…" multiline accessibilityLabel="Note" />
      </View>

      <PrimaryButton label={editing ? 'Save' : 'Add plan'} onPress={save} disabled={!canSavePlan(draft, today, categories, editing)} />
      {editing ? (
        <Pressable accessibilityRole="button" onPress={remove} style={styles.delete}>
          <Txt size={15} weight={600} color={t.cat.love}>
            Delete plan
          </Txt>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

function Wheel({ label, value, onChange, dark }: { label: string; value: Minutes; onChange: (m: Minutes) => void; dark: boolean }) {
  const t = useTheme();
  return (
    <View>
      <Txt size={12} weight={600} color={t.muted}>
        {label}
      </Txt>
      <DateTimePicker
        value={toDate(value)}
        mode="time"
        display="spinner"
        minuteInterval={5}
        themeVariant={dark ? 'dark' : 'light'}
        onValueChange={(_, date) => onChange(toMinutes(date))}
        style={{ height: 150 }}
      />
    </View>
  );
}

function RoundButton({ icon, label, disabled, onPress }: { icon: 'left' | 'right'; label: string; disabled: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.round, { backgroundColor: t.fieldBg, opacity: disabled ? 0.35 : 1 }]}
    >
      <Icon name={icon} size={18} color={t.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: 18, paddingTop: 22, gap: 16 },
  fld: { gap: 8 },
  three: { flexDirection: 'row', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kind: { flexBasis: '30%', flexGrow: 1, minWidth: 96 },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  half: { flexBasis: '47%', flexGrow: 1 },
  miniNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  days7: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 1 },
  timebox: { borderRadius: 16, padding: 10, gap: 8 },
  seg: { flexDirection: 'row', gap: 4, borderRadius: 14, padding: 4 },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  delete: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
