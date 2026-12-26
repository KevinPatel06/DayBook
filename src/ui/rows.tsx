// Settings rows, shared by the planner's Settings tab and DayBook's.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { useTheme } from './ThemeContext';
import { Txt } from './Txt';

export function Section({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <Txt size={12} weight={600} color={t.onBgMuted} style={styles.section}>
      {String(children).toUpperCase()}
    </Txt>
  );
}

export function LinkRow({
  label,
  detail,
  onPress,
  first = false,
  expanded,
  dot,
}: {
  label: string;
  detail?: string;
  onPress: () => void;
  first?: boolean;
  expanded?: boolean;
  /** A color to show before the label. */
  dot?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={({ pressed }) => [styles.link, { borderTopWidth: first ? 0 : 1, borderTopColor: t.line, opacity: pressed ? 0.7 : 1 }]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <Txt size={15} color={t.ink} style={{ flex: 1 }}>
        {label}
      </Txt>
      {detail ? (
        <Txt size={13} color={t.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
          {detail}
        </Txt>
      ) : null}
      <Icon name="right" size={18} color={t.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 6, marginBottom: -6, marginLeft: 4, letterSpacing: 0.7 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
});
