// Add anything as a sheet with the keyboard already up: where the widget and the expense reminder land.
import { router } from 'expo-router';
import { useRef } from 'react';
import { ScrollView, StyleSheet, type TextInputInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddBox, CaughtList } from '../home/AddAnything';
import { useAddAnything } from '../home/useAddAnything';
import { useTheme } from '../ui/ThemeContext';
import { Txt } from '../ui/Txt';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function AddSheet() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const input = useRef<TextInputInstance>(null);
  const add = useAddAnything();
  return (
    <ScrollView style={{ backgroundColor: t.bg }} contentContainerStyle={[styles.sheet, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Txt kind="display" weight={700} size={24} accessibilityRole="header" style={{ letterSpacing: -0.5 }}>
        Add anything
      </Txt>
      <AddBox
        autoFocus
        text={add.text}
        onText={add.setText}
        ready={add.ready}
        total={add.items.length}
        savedLine={add.savedLine}
        onSave={() => {
          if (add.save()) close();
        }}
        input={input}
      />
      {add.items.length ? (
        <CaughtList items={add.items} onKind={add.setKind} />
      ) : (
        <View style={{ gap: 6, paddingHorizontal: 8 }}>
          {['coffee 5, gas 50 yesterday', 'dinner with Sam fri 7:30', 'call the dentist'].map((e) => (
            <Txt key={e} size={15} color={t.onBgMuted}>
              {e}
            </Txt>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ sheet: { paddingHorizontal: 16, paddingTop: 24, gap: 14 } });
