import DateTimePicker from '@react-native-community/datetimepicker';
import { StyleSheet, View } from 'react-native';

import type { Minutes } from '../domain/types';
import { useTheme } from './ThemeContext';
import { Txt } from './Txt';

/** A label with iOS's small time button beside it. */
export function TimeField({ label, value, onChange }: { label: string; value: Minutes; onChange: (m: Minutes) => void }) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <Txt size={15} color={t.ink} style={{ flex: 1 }}>
        {label}
      </Txt>
      <DateTimePicker
        value={new Date(2000, 0, 1, Math.floor(value / 60), value % 60)}
        mode="time"
        display="compact"
        minuteInterval={5}
        themeVariant={t.dark ? 'dark' : 'light'}
        accessibilityLabel={label}
        onValueChange={(_, d) => onChange(d.getHours() * 60 + d.getMinutes())}
      />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 } });
