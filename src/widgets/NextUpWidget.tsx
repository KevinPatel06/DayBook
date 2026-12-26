// The next thing on, from the routine and the plans.
import { Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, kerning, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { NextUpProps } from './data';

const NextUp = (props: NextUpProps, environment: WidgetEnvironment) => {
  'widget';
  const family = environment.widgetFamily;
  const url = widgetURL('daybook://planner');
  if (family === 'accessoryInline') return <Text modifiers={[url, containerBackground('clear', 'widget')]}>{props.headline}</Text>;
  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' }), url, containerBackground('clear', 'widget')]}>
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), lineLimit(1)]}>Next</Text>
        <Text modifiers={[font({ size: 17, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{props.headline}</Text>
        <Text modifiers={[font({ size: 13, weight: 'medium' }), lineLimit(1)]}>{props.line}</Text>
      </VStack>
    );
  }
  const ink = '#1F1300';
  const size = props.headline.length <= 14 ? 28 : props.headline.length <= 26 ? 23 : 19;
  return (
    <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), url, containerBackground('#FF8A4C', 'widget')]}>
      <Text modifiers={[font({ size: 14, weight: 'bold' }), foregroundStyle(ink)]}>Next</Text>
      <Text modifiers={[font({ size, weight: 'bold' }), foregroundStyle(ink), kerning(-0.6), lineLimit(3), minimumScaleFactor(0.7)]}>{props.headline}</Text>
      <Spacer minLength={0} />
      <Text modifiers={[font({ size: 14, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.7)]}>{props.line}</Text>
    </VStack>
  );
};

export default createWidget<NextUpProps>('NextUp', NextUp, { headline: 'Your day', line: 'Open DayBook once to start' });
