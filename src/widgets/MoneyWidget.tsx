// A button for Money: its tile from Home, straight into the budget.
import { AccessoryWidgetBackground, Capsule, Circle, Image, Text, ZStack } from '@expo/ui/swift-ui';
import { accessibilityLabel, containerBackground, font, foregroundStyle, frame, offset, padding, rotationEffect, strokeBorder, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { MoneyProps } from './data';

const MoneyButton = (props: MoneyProps, environment: WidgetEnvironment) => {
  'widget';
  const url = widgetURL('daybook://money');
  if (environment.widgetFamily === 'accessoryCircular') {
    return (
      <ZStack modifiers={[url, containerBackground('clear', 'widget'), accessibilityLabel('Money')]}>
        <AccessoryWidgetBackground />
        <Image systemName="dollarsign" modifiers={[font({ size: 26, weight: 'bold' })]} />
      </ZStack>
    );
  }
  // iOS's tinted or clear Home Screen and StandBy: no background, and one color for everything, so only how see-through it is can tell things apart.
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const ticks = Array.from({ length: 13 }, (_, i) => i);
  // A button should look alive before there's a budget too.
  const lit = props.ready ? (props.left > 0 ? Math.max(1, Math.round(props.left * 13)) : 0) : 8;
  return (
    <ZStack alignment="topLeading" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), url, containerBackground('#174F36', 'widget'), accessibilityLabel('Money')]}>
      <ZStack modifiers={[frame({ width: 132, height: 132 }), frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'bottomTrailing' }), offset({ x: 4, y: 26 })]}>
        {ticks.map((i) => (
          <Capsule key={`tick${i}`} modifiers={[foregroundStyle(i < lit ? (flat ? '#FFFFFF' : '#7FE0B0') : flat ? '#FFFFFF33' : '#2C6B4A'), frame({ width: 9.5, height: 23 }), offset({ y: -54 }), rotationEffect(-108 + i * 18)]} />
        ))}
        <Circle modifiers={[foregroundStyle(flat ? '#FFFFFF4D' : '#F2B04A'), frame({ width: 40, height: 40 })]} />
        <Circle modifiers={[foregroundStyle('clear'), strokeBorder({ shape: 'circle', content: flat ? '#FFFFFF' : '#D98F1F', style: { lineWidth: 2.5 } }), frame({ width: 30, height: 30 })]} />
      </ZStack>
      <Text modifiers={[font({ size: 20, weight: 'bold' }), foregroundStyle('#FFFFFF'), padding({ leading: 16, top: 13 })]}>Money</Text>
    </ZStack>
  );
};

export default createWidget<MoneyProps>('Money', MoneyButton, { ready: false, left: 0, big: '', under: '', extra: '', needs: '' });
