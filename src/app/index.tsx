// DayBook's home: pick an app, or add anything without opening one.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, type TextInputInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddBox, Caught } from '../home/AddAnything';
import { APPS } from '../home/apps';
import { AppTiles } from '../home/AppTiles';
import { useAddAnything } from '../home/useAddAnything';
import { shortDate, weekdayName } from '../lib/format';
import { Icon } from '../ui/Icon';
import { FadeIn } from '../ui/motion';
import { useTheme } from '../ui/ThemeContext';
import { Txt } from '../ui/Txt';
import { useToday } from '../ui/useNow';

/** Long enough for the slide back to Home to finish first. */
const PRELOAD_AFTER_MS = 500;

export default function Home() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const input = useRef<TextInputInstance>(null);
  const [writing, setWriting] = useState(false);
  const add = useAddAnything();
  const hideKeyboard = () => input.current?.blur();

  // Get the apps ready behind the scenes, so a tap opens them already drawn.
  useFocusEffect(
    useCallback(() => {
      const wait = setTimeout(() => APPS.forEach((a) => router.prefetch(a.href)), PRELOAD_AFTER_MS);
      return () => clearTimeout(wait);
    }, []),
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}>
      {/* A touch on any empty part puts the keyboard away. */}
      <Pressable accessible={false} onPress={hideKeyboard} style={[styles.page, { paddingTop: insets.top + 10 }]}>
        <View style={styles.top}>
          <View style={styles.date}>
            <Txt kind="display" weight={700} size={30} accessibilityRole="header" style={{ letterSpacing: -0.6 }}>
              {weekdayName(today)}
            </Txt>
            <Txt size={15} weight={500} color={t.onBgMuted}>
              {shortDate(today)}
            </Txt>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="DayBook settings" onPress={() => router.navigate('/settings')} style={({ pressed }) => [styles.settings, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon name="sliders" size={22} color={t.onBgMuted} />
          </Pressable>
        </View>
        {writing && add.items.length ? (
          <FadeIn key="caught">
            <Caught items={add.items} onKind={add.setKind} />
          </FadeIn>
        ) : (
          <AppTiles apps={APPS} />
        )}
        {/* The keyboard is up with nothing typed: touching anywhere else puts it away first, rather than opening an app. */}
        {writing && !add.items.length ? <Pressable accessibilityRole="button" accessibilityLabel="Close the keyboard" onPressIn={hideKeyboard} style={StyleSheet.absoluteFill} /> : null}
      </Pressable>
      <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: writing ? 12 : Math.max(insets.bottom, 14) }}>
        <AddBox
          text={add.text}
          onText={add.setText}
          ready={add.ready}
          total={add.items.length}
          savedLine={add.savedLine}
          onSave={() => {
            if (add.save()) hideKeyboard();
          }}
          onClose={
            writing || add.text
              ? () => {
                  add.setText('');
                  hideKeyboard();
                }
              : undefined
          }
          input={input}
          onFocus={() => setWriting(true)}
          onBlur={() => setWriting(false)}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingHorizontal: 16, gap: 14 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  settings: { width: 44, height: 44, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
});
