// The Add anything box and the list of what it caught.
import type { RefObject } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, type TextInputInstance, View } from 'react-native';

import { font } from '../ui/fonts';
import { Icon, type IconName } from '../ui/Icon';
import { shadow } from '../ui/kit';
import { useTheme } from '../ui/ThemeContext';
import { Txt } from '../ui/Txt';
import { type AddItem, type AddKind, KIND_NAME, nextKind } from './parse';

const KIND_ICON: Record<AddKind, IconName> = { expense: 'cash', plan: 'cal', task: 'flag', note: 'note' };

type ListProps = { items: AddItem[]; onKind: (index: number, kind: AddKind) => void };

/** The list on Home: it sits on the box and scrolls when it's long. */
export function Caught(props: ListProps) {
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end' }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <CaughtList {...props} />
    </ScrollView>
  );
}

/** What was caught, one row each. Tapping the kind on the right changes it. */
export function CaughtList({ items, onKind }: ListProps) {
  const t = useTheme();
  return (
    <View style={[styles.list, { backgroundColor: t.card }, shadow(t)]}>
      {items.map((it, i) => (
        <View key={`${i}:${it.raw}`} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: t.line }]}>
          <View style={[styles.icon, { backgroundColor: t.fieldBg }]}>
            <Icon name={KIND_ICON[it.kind]} size={20} color={t.ink} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt size={16} weight={600} color={t.ink} numberOfLines={1}>
              {it.title}
            </Txt>
            <Txt size={13} weight={it.problem ? 600 : 500} color={it.problem ? t.accentText : t.muted} numberOfLines={1}>
              {it.detail}
            </Txt>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${it.title} is a ${KIND_NAME[it.kind].toLowerCase()}. Change to ${KIND_NAME[nextKind(it.kind)].toLowerCase()}.`}
            onPress={() => onKind(i, nextKind(it.kind))}
            style={({ pressed }) => [styles.kind, { backgroundColor: t.fieldBg, opacity: pressed ? 0.7 : 1 }]}
          >
            <Txt size={14} weight={600} color={t.ink}>
              {KIND_NAME[it.kind]}
            </Txt>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

export function AddBox({
  text,
  onText,
  ready,
  total,
  savedLine,
  onSave,
  onClose,
  input,
  autoFocus = false,
  onFocus,
  onBlur,
}: {
  text: string;
  onText: (text: string) => void;
  /** How many of the `total` caught items can be saved. */
  ready: number;
  total: number;
  savedLine: string | null;
  onSave: () => void;
  /** Shows an X in the box while there's something to put away: what's typed, or just the keyboard. */
  onClose?: () => void;
  input: RefObject<TextInputInstance | null>;
  autoFocus?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const t = useTheme();
  const label = total <= 1 ? 'Save' : ready === total ? `Save all ${total}` : `Save ${ready} of ${total}`;
  return (
    <View style={[styles.box, { backgroundColor: t.card }, shadow(t)]}>
      {savedLine && total === 0 ? (
        <View style={styles.saved} accessibilityLiveRegion="polite">
          <Icon name="check" size={18} color={t.doneCheck} strokeWidth={2.8} />
          <Txt size={15} weight={600} color={t.doneCheck}>
            {savedLine}
          </Txt>
        </View>
      ) : null}
      <View style={styles.boxRow}>
        <TextInput
          ref={input}
          accessibilityLabel="Add anything"
          value={text}
          onChangeText={onText}
          placeholder="Add anything: coffee 5, lunch Fri"
          placeholderTextColor={t.muted}
          selectionColor={t.accent}
          keyboardAppearance={t.dark ? 'dark' : 'light'}
          multiline
          autoFocus={autoFocus}
          onFocus={onFocus}
          onBlur={onBlur}
          style={[styles.input, { color: t.ink, fontFamily: font('body', 500) }]}
        />
        {onClose ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={text ? 'Erase and close' : 'Close the keyboard'}
            onPress={onClose}
            style={({ pressed }) => [styles.plus, { backgroundColor: t.fieldBg, opacity: pressed ? 0.7 : 1 }]}
          >
            <Icon name="close" size={21} strokeWidth={2.5} color={t.ink} />
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add"
            onPress={() => input.current?.focus()}
            style={({ pressed }) => [styles.plus, { backgroundColor: t.dark ? '#F2F3F5' : t.strong, opacity: pressed ? 0.8 : 1 }]}
          >
            <Icon name="plus" size={23} strokeWidth={2.5} color={t.dark ? '#16181C' : t.strongInk} />
          </Pressable>
        )}
      </View>
      {total > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: ready === 0 }}
          disabled={ready === 0}
          onPress={onSave}
          style={({ pressed }) => [styles.save, { backgroundColor: t.accent, opacity: ready === 0 ? 0.45 : pressed ? 0.85 : 1 }]}
        >
          <Txt size={17} weight={700} color={t.ringInk}>
            {label}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: 22, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66 },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  kind: { minHeight: 44, paddingHorizontal: 14, borderRadius: 15, justifyContent: 'center' },
  box: { borderRadius: 26, padding: 9, gap: 8 },
  boxRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingTop: 4 },
  input: { flex: 1, minHeight: 48, maxHeight: 110, paddingHorizontal: 11, paddingTop: 13, paddingBottom: 11, fontSize: 16.5 },
  plus: { width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  save: { minHeight: 52, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
