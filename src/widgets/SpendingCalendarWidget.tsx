// The month's spending, a square a day: gold when nothing was spent, brighter green the more that was.
import { Circle, HStack, RoundedRectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityHidden, containerBackground, font, foregroundStyle, frame, kerning, lineLimit, minimumScaleFactor, strokeBorder, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { SpendingProps } from './budget';

const SpendingCalendar = (props: SpendingProps, environment: WidgetEnvironment) => {
  'widget';
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const paint = (color: string, see = 'FF') => foregroundStyle(flat ? `#FFFFFF${see}` : color);
  const root = [frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), widgetURL('daybook://money'), containerBackground('#174F36', 'widget')];
  if (!props.ready) {
    return (
      <VStack alignment="leading" spacing={0} modifiers={root}>
        <Text modifiers={[font({ size: 18, weight: 'bold' }), paint('#FFFFFF'), lineLimit(2)]}>Spending calendar</Text>
        <Spacer minLength={4} />
        <Text modifiers={[font({ size: 13.5, weight: 'semibold' }), paint('#A8E6C5', 'B3'), lineLimit(3)]}>Open Money to set up your budget</Text>
      </VStack>
    );
  }

  const medium = environment.widgetFamily === 'systemMedium';
  const weeks = Array.from({ length: Math.ceil(props.cells.length / 7) }, (_, i) => props.cells.slice(i * 7, i * 7 + 7));
  const tall = weeks.length > 5;
  const size = medium ? (tall ? 14.6 : 18) : tall ? 10.8 : 13;
  const gap = medium ? (tall ? 4.2 : 5) : tall ? 3.4 : 4;
  const colors = { blank: ['#00000000', '00'], none: ['#F2B04A', 'FF'], low: ['#2F8259', '40'], mid: ['#62BE93', '73'], high: ['#C2F0D8', 'B3'], ahead: ['#1F5C40', '1A'] };
  // Without color, the days with nothing spent stand out as circles.
  const square = (look: keyof typeof colors, s: number) =>
    flat && look === 'none' ? <Circle modifiers={[paint('#FFFFFF'), frame({ width: s, height: s })]} /> : <RoundedRectangle cornerRadius={s * 0.31} modifiers={[foregroundStyle(look === 'blank' ? 'clear' : flat ? `#FFFFFF${colors[look][1]}` : colors[look][0]), frame({ width: s, height: s })]} />;
  const grid = (
    <VStack alignment="leading" spacing={gap} modifiers={[accessibilityHidden(true)]}>
      {weeks.map((week, row) => (
        <HStack key={`week${row}`} spacing={gap}>
          {week.map((d, i) => (
            <ZStack key={`day${i}`} modifiers={[frame({ width: size, height: size })]}>
              {square(d.look, size)}
              {d.today ? <RoundedRectangle cornerRadius={size * 0.31 + 2} modifiers={[foregroundStyle('clear'), strokeBorder({ shape: 'roundedRectangle', cornerRadius: size * 0.31 + 2, content: '#FFFFFF', style: { lineWidth: 2 } }), frame({ width: size + 4, height: size + 4 })]} /> : null}
            </ZStack>
          ))}
        </HStack>
      ))}
    </VStack>
  );

  if (medium) {
    const key = [font({ size: 12.5, weight: 'semibold' }), paint('#DDF3E7', 'D9'), lineLimit(1), minimumScaleFactor(0.8)];
    return (
      <HStack spacing={18} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }), widgetURL('daybook://money'), containerBackground('#174F36', 'widget')]}>
        {grid}
        <VStack alignment="leading" spacing={1} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' })]}>
          <Text modifiers={[font({ size: props.spent.length > 6 ? 25 : 32, weight: 'heavy' }), paint('#FFFFFF'), kerning(-0.8), lineLimit(1), minimumScaleFactor(0.6)]}>{props.spent}</Text>
          <Text modifiers={[font({ size: 13, weight: 'semibold' }), paint('#A8E6C5', 'B3'), lineLimit(1), minimumScaleFactor(0.8)]}>spent this month</Text>
          <Spacer minLength={6} />
          <HStack spacing={7}>
            {square('none', 12)}
            <Text modifiers={key}>{`No spend: ${props.free}`}</Text>
          </HStack>
          <HStack spacing={7} modifiers={[frame({ height: 19 })]}>
            <HStack spacing={3}>
              {square('low', 12)}
              {square('mid', 12)}
              {square('high', 12)}
            </HStack>
            <Text modifiers={key}>Less to more</Text>
          </HStack>
        </VStack>
      </HStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={0} modifiers={root}>
      <HStack alignment="lastTextBaseline" spacing={5}>
        <Text modifiers={[font({ size: 24, weight: 'heavy' }), paint('#FFFFFF')]}>{String(props.free)}</Text>
        <Text modifiers={[font({ size: 13.5, weight: 'semibold' }), paint('#FFFFFF'), lineLimit(1), minimumScaleFactor(0.8)]}>{props.free === 1 ? 'no-spend day' : 'no-spend days'}</Text>
      </HStack>
      <Spacer minLength={0} />
      {grid}
    </VStack>
  );
};

export default createWidget<SpendingProps>('SpendingCalendar', SpendingCalendar, { ready: false, free: 0, spent: '', cells: [] });
