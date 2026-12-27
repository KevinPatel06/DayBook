// Home's tiles: a color block each. Two big ones while there are two apps, a two-across grid once there are more.
import { router } from 'expo-router';
import { useState } from 'react';
import { type LayoutChangeEvent, ScrollView, StyleSheet, View } from 'react-native';

import { PressScale } from '../ui/motion';
import { Txt } from '../ui/Txt';
import type { HomeApp } from './apps';
import { PICTURE_RATIO } from './pictures';

const GAP = 10;
/** The least a small tile can be and still show its picture. Below this the grid scrolls. */
const MIN_SMALL = 112;
const AMBER = '#F2B04A';
const AMBER_INK = '#2A1C00';

export function AppTiles({ apps }: { apps: HomeApp[] }) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox((b) => (b.width === width && b.height === height ? b : { width, height }));
  };
  const wide = apps.length <= 2;
  const rows = wide ? apps.length : Math.ceil(apps.length / 2);
  const fit = (box.height - GAP * (rows - 1)) / rows;
  const height = wide ? fit : Math.max(MIN_SMALL, Math.min(fit, 190));
  const width = wide ? box.width : (box.width - GAP) / 2;
  const tiles = box.width > 0 ? apps.map((a) => <AppTile key={a.id} app={a} width={width} height={height} wide={wide} />) : null;
  return (
    <View style={{ flex: 1 }} onLayout={onLayout}>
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

/** Long headlines step down in size, so "Dinner with Sam and Alex at 7:00" still fits in two lines. */
const bigSize = (text: string, most: number) => (text.length <= 12 ? most : text.length <= 24 ? Math.min(most, 34) : 26);

function AppTile({ app, width, height, wide }: { app: HomeApp; width: number; height: number; wide: boolean }) {
  const facts = app.useFacts();
  const { bg, ink, soft } = app.look;
  const size = bigSize(facts.big, app.bigSize);
  // The picture hangs off the bottom edge; on a short tile it shrinks so the words stay clear.
  const picture = wide ? Math.min(232, width * 0.65, (height - 60) / PICTURE_RATIO) : Math.min(104, width * 0.6);
  const words = wide ? [facts.big, facts.under, facts.extra] : [facts.short];
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={[app.name, ...words, facts.needs].filter(Boolean).join('. ')}
      onPress={() => router.navigate(app.href)}
      style={{ width, height, borderRadius: wide ? 28 : 22, backgroundColor: bg, overflow: 'hidden' }}
    >
      <View style={wide ? styles.widePicture : styles.smallPicture}>
        <app.Picture width={picture} />
      </View>
      {wide ? (
        <View style={styles.wideWords}>
          <Txt weight={700} size={18} color={ink}>
            {app.name}
          </Txt>
          <Txt weight={700} size={size} color={ink} numberOfLines={2} style={{ letterSpacing: -size * 0.045, lineHeight: size * 1.08, marginTop: 5 }}>
            {facts.big}
          </Txt>
          <Txt weight={600} size={16} color={ink} style={{ marginTop: 3 }}>
            {facts.under}
          </Txt>
          {facts.extra ? (
            <Txt weight={600} size={16} color={soft} style={{ marginTop: 2 }}>
              {facts.extra}
            </Txt>
          ) : null}
        </View>
      ) : (
        <View style={styles.smallWords}>
          <Txt weight={600} size={14.5} color={ink}>
            {app.name}
          </Txt>
          <Txt weight={700} size={19} color={ink} numberOfLines={2} style={{ letterSpacing: -0.4, lineHeight: 22 }}>
            {facts.short}
          </Txt>
        </View>
      )}
      {facts.needs ? (
        wide ? (
          <View style={styles.chip}>
            <Txt size={13} weight={700} color={AMBER_INK}>
              {facts.needs}
            </Txt>
          </View>
        ) : (
          <View style={styles.dot} />
        )
      ) : null}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  wideWords: { position: 'absolute', left: 20, right: 20, top: 16 },
  smallWords: { position: 'absolute', left: 14, right: 14, top: 10 },
  widePicture: { position: 'absolute', right: -4, bottom: -32 },
  smallPicture: { position: 'absolute', right: 2, bottom: -14 },
  chip: { position: 'absolute', right: 16, top: 16, backgroundColor: AMBER, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  dot: { position: 'absolute', right: 13, top: 14, width: 12, height: 12, borderRadius: 6, backgroundColor: AMBER },
});
