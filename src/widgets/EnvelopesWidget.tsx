// Budget categories as envelopes that drain as you spend. The small one shows the category chosen on the widget.
import { Gauge, HStack, RoundedRectangle, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { accessibilityHidden, containerBackground, fixedSize, font, foregroundStyle, frame, gaugeStyle, kerning, lineLimit, minimumScaleFactor, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { EnvelopesProps } from './budget';

const Envelopes = (props: EnvelopesProps, environment: WidgetEnvironment<{ category?: string }>) => {
  'widget';
  const family = environment.widgetFamily;
  const dark = environment.colorScheme === 'dark';
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const paint = (color: string, see = 'FF') => foregroundStyle(flat ? `#FFFFFF${see}` : color);
  // Empty above, full below. A list of colors rather than a height, so it's right at any widget size.
  const level = (share: number, full: string, empty: string) => {
    const steps = 80;
    const from = steps - Math.round(share * steps);
    return { type: 'linearGradient' as const, colors: Array.from({ length: steps }, (_, i) => (i < from ? empty : full)), startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } };
  };
  const url = widgetURL('daybook://money');
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' });
  const picked = props.items.find((i) => i.name === environment.configuration?.category);
  const items = picked ? [picked, ...props.items.filter((i) => i !== picked)] : props.items;
  const first = items[0] as EnvelopesProps['items'][number] | undefined;

  if (family === 'accessoryCircular') {
    const word = first ? (first.name.length > 9 ? first.name.split(' ')[0] : first.name) : 'budget';
    return (
      <Gauge
        value={first?.share ?? 0}
        currentValueLabel={
          <VStack spacing={-2}>
            <Text modifiers={[font({ size: 17, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.5)]}>{first ? `${first.perDay ? '' : '−'}${first.left}` : '–'}</Text>
            <Text modifiers={[font({ size: 10, weight: 'semibold' }), lineLimit(1), minimumScaleFactor(0.6)]}>{word}</Text>
          </VStack>
        }
        modifiers={[gaugeStyle('circularCapacity'), url, containerBackground('clear', 'widget')]}
      />
    );
  }

  const ink = '#1F1300';
  if (!first) {
    return (
      <VStack alignment="leading" spacing={0} modifiers={[fill, url, containerBackground('#FFDCC6', 'widget')]}>
        <Text modifiers={[font({ size: 18, weight: 'bold' }), paint(ink)]}>Envelopes</Text>
        <Spacer minLength={4} />
        <Text modifiers={[font({ size: 13.5, weight: 'semibold' }), paint(ink, 'B3'), lineLimit(3)]}>{props.note}</Text>
      </VStack>
    );
  }

  if (family === 'systemMedium') {
    const c = dark ? { bg: '#1C1E22', ink: '#F2F3F5', soft: '#A3A8B0', empty: '40' } : { bg: '#FFFFFF', ink: '#16181C', soft: '#5B616B', empty: '33' };
    return (
      <HStack spacing={11} modifiers={[fill, url, containerBackground(c.bg, 'widget')]}>
        {items.slice(0, 4).map((e) => (
          <VStack key={e.name} spacing={0} modifiers={[frame({ maxWidth: Infinity })]}>
            <RoundedRectangle cornerRadius={17} modifiers={[foregroundStyle(level(e.share, flat ? '#FFFFFFD9' : e.color, flat ? '#FFFFFF26' : `${e.color}${c.empty}`)), accessibilityHidden(true)]} />
            <Text modifiers={[font({ size: 17, weight: 'heavy' }), e.perDay ? paint(c.ink) : paint(dark ? '#FF9C86' : '#C2321F'), lineLimit(1), minimumScaleFactor(0.7), frame({ height: 21 }), padding({ top: 5 })]}>{e.perDay ? e.left : `−${e.left}`}</Text>
            <Text modifiers={[font({ size: 12, weight: 'semibold' }), paint(c.soft, 'B3'), lineLimit(1), minimumScaleFactor(0.75), frame({ height: 15 })]}>{e.name}</Text>
          </VStack>
        ))}
      </HStack>
    );
  }

  const text = (
    <VStack alignment="leading" spacing={0} modifiers={[fill]}>
      <Text modifiers={[font({ size: 15, weight: 'bold' }), paint(ink), lineLimit(1), minimumScaleFactor(0.8)]}>{first.name}</Text>
      <Text modifiers={[font({ size: first.left.length > 5 ? 32 : first.left.length > 4 ? 38 : 46, weight: 'heavy' }), paint(ink), kerning(-1.2), lineLimit(1), minimumScaleFactor(0.6), fixedSize({ horizontal: false, vertical: true }), frame({ height: 48, alignment: 'leading' })]}>{first.left}</Text>
      <Text modifiers={[font({ size: 13.5, weight: 'semibold' }), paint(ink), lineLimit(1), minimumScaleFactor(0.8)]}>{first.of}</Text>
      <Spacer minLength={0} />
      <Text modifiers={[font({ size: 14, weight: 'bold' }), paint(ink), lineLimit(1)]}>{first.perDay || 'Over budget'}</Text>
    </VStack>
  );
  if (!flat) return <VStack modifiers={[url, containerBackground(level(first.share, '#FF8A4C', '#FFDCC6'), 'widget')]}>{text}</VStack>;
  // The background is gone here, so the level is drawn as a tube beside the words.
  return (
    <HStack spacing={8} modifiers={[url, containerBackground('#FFDCC6', 'widget')]}>
      {text}
      <RoundedRectangle cornerRadius={7} modifiers={[foregroundStyle(level(first.share, '#FFFFFFD9', '#FFFFFF26')), frame({ width: 14 }), accessibilityHidden(true)]} />
    </HStack>
  );
};

export default createWidget<EnvelopesProps, { category?: string }>('Envelopes', Envelopes, { ready: false, note: 'Open DayBook once to start', items: [] });
