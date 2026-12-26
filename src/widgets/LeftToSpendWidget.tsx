// How much is left to spend this month, on the budget's gauge.
import { Capsule, Gauge, HStack, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { background, containerBackground, font, foregroundStyle, frame, gaugeStyle, lineLimit, minimumScaleFactor, offset, padding, rotationEffect, shapes, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { MoneyProps } from './data';

const LeftToSpend = (props: MoneyProps, environment: WidgetEnvironment) => {
  'widget';
  const family = environment.widgetFamily;
  const url = widgetURL('daybook://money');
  if (family === 'accessoryCircular') {
    return (
      <Gauge
        value={props.left}
        currentValueLabel={<Text modifiers={[font({ size: 15, weight: 'bold' }), minimumScaleFactor(0.5)]}>{props.ready ? props.big : '–'}</Text>}
        modifiers={[gaugeStyle('circularCapacity'), url, containerBackground('clear', 'widget')]}
      />
    );
  }
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' }), url, containerBackground('clear', 'widget')]}>
        <Text modifiers={[font({ size: 16, weight: 'bold' }), lineLimit(1)]}>{`${props.big} ${props.under}`}</Text>
        <Gauge value={props.left} modifiers={[gaugeStyle('linearCapacity')]} />
        {props.extra ? <Text modifiers={[font({ size: 13, weight: 'medium' }), lineLimit(1)]}>{props.extra}</Text> : null}
      </VStack>
    );
  }

  // iOS's tinted or clear Home Screen and StandBy: no background, and one color for everything, so only how see-through it is can tell things apart.
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const ink = '#FFFFFF';
  const soft = flat ? '#FFFFFFCC' : '#A8E6C5';
  const lit = props.left > 0 ? Math.max(1, Math.round(props.left * 17)) : 0;
  const medium = family === 'systemMedium';
  // The middle of the gauge's circle sits low, so its open end is at the bottom.
  const gauge = (
    <ZStack modifiers={[frame({ width: 132, height: 100 })]}>
      {Array.from({ length: 17 }, (_, i) => (
        <Capsule key={`tick${i}`} modifiers={[foregroundStyle(i < lit ? (flat ? '#FFFFFF' : '#7FE0B0') : flat ? '#FFFFFF33' : '#2C6B4A'), frame({ width: 8, height: 20 }), offset({ y: -54 }), rotationEffect(-116 + i * 14.5), offset({ y: 14 })]} />
      ))}
      {medium ? null : (
        <VStack spacing={0} modifiers={[frame({ width: 76 }), offset({ y: 15 })]}>
          <Text modifiers={[font({ size: props.big.length > 6 ? 18 : props.big.length > 4 ? 22 : 28, weight: 'bold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.6)]}>{props.big}</Text>
          <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.7)]}>{props.under}</Text>
        </VStack>
      )}
    </ZStack>
  );
  const needs = props.needs ? (
    <Text modifiers={[font({ size: 12, weight: 'bold' }), foregroundStyle(flat ? '#FFFFFF' : '#2A1C00'), lineLimit(1), padding({ horizontal: 9, vertical: 4 }), background(flat ? '#FFFFFF40' : '#F2B04A', shapes.roundedRectangle({ cornerRadius: 9 }))]}>{props.needs}</Text>
  ) : null;

  if (medium) {
    return (
      <HStack spacing={12} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), url, containerBackground('#174F36', 'widget')]}>
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ size: props.big.length > 6 ? 32 : 46, weight: 'bold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.6)]}>{props.big}</Text>
          <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1)]}>{props.under}</Text>
          {props.extra ? <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(soft), lineLimit(1)]}>{props.extra}</Text> : null}
          {needs}
        </VStack>
        <Spacer minLength={0} />
        {gauge}
      </HStack>
    );
  }
  return (
    <VStack spacing={2} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity }), url, containerBackground('#174F36', 'widget')]}>
      {gauge}
      {needs ?? (props.extra ? <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(soft), lineLimit(1)]}>{props.extra}</Text> : null)}
    </VStack>
  );
};

export default createWidget<MoneyProps>('LeftToSpend', LeftToSpend, { ready: false, left: 0, big: 'Budget', under: 'open DayBook', extra: '', needs: '' });
