// The next thing on, from the routine and the plans.
import { HStack, RoundedRectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { accessibilityHidden, containerBackground, font, foregroundStyle, frame, kerning, lineLimit, minimumScaleFactor, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { NextUpProps } from './planner';

const NextUp = (props: NextUpProps, environment: WidgetEnvironment) => {
  'widget';
  const family = environment.widgetFamily;
  const url = widgetURL('daybook://planner');
  if (family === 'accessoryInline') return <Text modifiers={[url, containerBackground('clear', 'widget')]}>{props.short}</Text>;
  if (family === 'accessoryRectangular') {
    const small = [font({ size: 13, weight: 'medium' }), lineLimit(1)];
    // The day to scale: dim where it has passed. Its parts share 150 points, which fits every iPhone.
    const day = props.parts.reduce((n, p) => n + p.length, 0);
    const room = 150 - (props.parts.length - 1) * 3;
    const part = (past: number) => ({ type: 'linearGradient' as const, colors: Array.from({ length: 24 }, (_, i) => (i < Math.round(past * 24) ? '#FFFFFF4D' : '#FFFFFF')), startPoint: { x: 0, y: 0.5 }, endPoint: { x: 1, y: 0.5 } });
    return (
      <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' }), url, containerBackground('clear', 'widget')]}>
        <Text modifiers={[font({ size: 16, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{props.headline}</Text>
        {props.at > 0 ? (
          // iOS counts this down by itself, without waking the widget.
          <Text modifiers={small}>
            in <Text date={new Date(props.at)} dateStyle="relative" />
          </Text>
        ) : (
          <Text modifiers={small}>{props.line}</Text>
        )}
        {day > 0 ? (
          <HStack spacing={3} modifiers={[padding({ top: 4 }), accessibilityHidden(true)]}>
            {props.parts.map((p, i) => (
              <RoundedRectangle key={`part${i}`} cornerRadius={5} modifiers={[foregroundStyle(part(p.past)), frame({ width: Math.max(4, (room * p.length) / day), height: 13 })]} />
            ))}
          </HStack>
        ) : null}
      </VStack>
    );
  }
  // iOS's tinted or clear Home Screen and StandBy: no background, and one color for everything, so only how see-through it is can tell things apart.
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const ink = flat ? '#FFFFFF' : '#1F1300';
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

export default createWidget<NextUpProps>('NextUp', NextUp, { headline: 'Your day', line: 'Open DayBook once to start', at: 0, short: 'Your day', parts: [] });
