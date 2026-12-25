// Home's picture tiles: wide ones while there are two apps, a two-across grid once there are more.
import { router } from 'expo-router';
import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { shadow } from '../ui/kit';
import { useTheme } from '../ui/ThemeContext';
import { Txt } from '../ui/Txt';
import type { HomeApp } from './apps';
import { PICTURE_RATIO } from './pictures';

const GAP = 10;
/** The least a small tile can be and still show its picture. Below this the grid scrolls. */
const MIN_SMALL = 112;

export function AppTiles({ apps }: { apps: HomeApp[] }) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ width, height });
  };
  const wide = apps.length <= 2;
  const rows = wide ? apps.length : Math.ceil(apps.length / 2);
  const fit = (box.height - GAP * (rows - 1)) / rows;
  const height = wide ? fit : Math.max(MIN_SMALL, Math.min(fit, 190));
  const width = wide ? box.width : (box.width - GAP) / 2;
  const tiles = box.width > 0 ? apps.map((a) => <AppTile key={a.id} app={a} width={width} height={height} wide={wide} />) : null;
  return (
    <View style={{ flex: 1, zIndex: 1 }} onLayout={onLayout}>
      {wide ? (
        <View style={{ gap: GAP }}>{tiles}</View>
      ) : (
        <ScrollView scrollEnabled={height * rows + GAP * (rows - 1) > box.height + 1} showsVerticalScrollIndicator={false} contentContainerStyle={styles.grid}>
          {tiles}
        </ScrollView>
      )}
    </View>
  );
}

function AppTile({ app, width, height, wide }: { app: HomeApp; width: number; height: number; wide: boolean }) {
  const t = useTheme();
  const needs = app.useNeeds();
  // The picture hangs off the bottom edge; on a short tile it shrinks so the name stays clear.
  const picture = wide ? Math.min(250, width * 0.7, (height - 16) / PICTURE_RATIO) : Math.min(122, width * 0.7);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={needs ? `${app.name}. ${needs}` : app.name}
      onPress={() => router.push(app.href)}
      style={({ pressed }) => [
        shadow(t),
        { width, height, borderRadius: wide ? 26 : 22, backgroundColor: t.card, transform: [{ scale: pressed ? 0.98 : 1 }] },
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { borderRadius: wide ? 26 : 22, overflow: 'hidden' }]}>
        <View style={{ position: 'absolute', right: 0, bottom: wide ? -34 : -16 }}>
          <app.Picture width={picture} />
        </View>
      </View>
      <View style={wide ? styles.wideLabel : styles.smallLabel}>
        <Txt weight={700} size={wide ? 27 : 17} color={t.ink} style={{ letterSpacing: wide ? -0.6 : -0.2 }}>
          {app.name}
        </Txt>
        {needs && wide ? (
          <View style={[styles.chip, { backgroundColor: t.nowChip }]}>
            <Txt size={13} weight={700} color={t.nowChipInk}>
              {needs}
            </Txt>
          </View>
        ) : null}
      </View>
      {needs && !wide ? <View style={[styles.dot, { backgroundColor: t.nowChip }]} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  wideLabel: { position: 'absolute', left: 20, top: 16, gap: 6, alignItems: 'flex-start' },
  smallLabel: { position: 'absolute', left: 14, top: 11 },
  chip: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
  dot: { position: 'absolute', right: 14, top: 16, width: 12, height: 12, borderRadius: 6 },
});
