// Bills due before the next payday, and how far off that is.
import { Circle, Gauge, HStack, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityHidden, containerBackground, fixedSize, font, foregroundStyle, frame, gaugeStyle, kerning, layoutPriority, lineLimit, minimumScaleFactor, offset, padding, strokeBorder, widgetURL, zIndex } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { BillsProps } from './budget';

const Bills = (props: BillsProps, environment: WidgetEnvironment) => {
  'widget';
  const family = environment.widgetFamily;
  const dark = environment.colorScheme === 'dark';
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const paint = (color: string, see = 'FF') => foregroundStyle(flat ? `#FFFFFF${see}` : color);
  const url = widgetURL('daybook://money');
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' });
  const known = props.days >= 0;
  const none = props.count === 0;
  const due = known ? 'before payday' : 'in 2 weeks';

  if (family === 'accessoryCircular') {
    return (
      <Gauge
        value={known ? Math.max(0, 1 - props.days / 14) : 0}
        currentValueLabel={
          <VStack spacing={-2}>
            <Text modifiers={[font({ size: props.days === 0 ? 14 : 19, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.6)]}>{!known ? '–' : props.days === 0 ? 'Today' : String(props.days)}</Text>
            <Text modifiers={[font({ size: 10, weight: 'semibold' }), lineLimit(1)]}>payday</Text>
          </VStack>
        }
        modifiers={[gaugeStyle('circularCapacity'), url, containerBackground('clear', 'widget')]}
      />
    );
  }
  if (family === 'accessoryRectangular') {
    const small = [font({ size: 13, weight: 'medium' }), lineLimit(1)];
    return (
      <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' }), url, containerBackground('clear', 'widget')]}>
        <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.8)]}>{!props.ready ? 'Bills and payday' : props.days === 0 ? 'Payday is today' : none ? `No bills ${due}` : `${props.total} ${due}`}</Text>
        {props.next.map((b, i) => (
          <HStack key={`bill${i}`} spacing={5}>
            <Text modifiers={small}>{`${b.amount} ${b.name}`}</Text>
            <Text modifiers={[...small, layoutPriority(1)]}>{b.when}</Text>
          </HStack>
        ))}
        {!props.ready ? <Text modifiers={small}>Open Money to set up</Text> : props.next.length < 2 && props.days > 0 ? <Text modifiers={small}>{`Payday ${props.payday}`}</Text> : null}
      </VStack>
    );
  }

  const coin = (size: number) => (
    <ZStack modifiers={[frame({ width: size, height: size }), accessibilityHidden(true)]}>
      <Circle modifiers={[paint('#F2B04A', '4D')]} />
      <Circle modifiers={[foregroundStyle('clear'), strokeBorder({ shape: 'circle', content: flat ? '#FFFFFF' : '#C07A12', style: { lineWidth: Math.max(2, size * 0.07) } }), frame({ width: size * 0.66, height: size * 0.66 })]} />
    </ZStack>
  );

  if (family === 'systemMedium') {
    const c = dark ? { bg: '#1C1E22', ink: '#F2F3F5', soft: '#A3A8B0', dot: '#4A4E56' } : { bg: '#FFFFFF', ink: '#16181C', soft: '#5B616B', dot: '#C6CBD2' };
    const slot = 300 / Math.max(1, props.line.length);
    const biggest = Math.min(32, slot * 1.5);
    return (
      <VStack alignment="leading" spacing={0} modifiers={[fill, url, containerBackground(c.bg, 'widget')]}>
        <HStack alignment="lastTextBaseline" spacing={7}>
          <Text modifiers={[font({ size: 22, weight: 'heavy' }), paint(c.ink), lineLimit(1), layoutPriority(1)]}>{!props.ready ? 'Bills and payday' : props.days === 0 ? 'Payday' : none ? 'No bills' : props.total}</Text>
          {props.ready ? <Text modifiers={[font({ size: 15, weight: 'semibold' }), paint(c.ink), lineLimit(1), minimumScaleFactor(0.8)]}>{props.days === 0 ? 'is today' : none ? due : known ? 'due before payday' : 'due in the next 2 weeks'}</Text> : null}
        </HStack>
        <Spacer minLength={0} />
        {!props.ready ? <Text modifiers={[font({ size: 14, weight: 'medium' }), paint(c.soft, 'B3'), lineLimit(2)]}>Open Money to set up your budget</Text> : null}
        <HStack spacing={0}>
          {props.line.map((d, i) => {
            const size = d.kind === 'bill' ? Math.max(9, biggest * (0.45 + 0.55 * d.size)) : 6;
            const words = (height: number) => [frame({ width: 74, height, alignment: d.align }), frame({ minWidth: 0, maxWidth: Infinity, alignment: d.align })];
            return (
              <VStack key={`day${i}`} spacing={0} modifiers={[frame({ minWidth: 0, maxWidth: Infinity }), zIndex(d.kind === 'payday' ? 2 : d.kind === 'bill' ? 1 : 0)]}>
                <ZStack modifiers={[frame({ height: 44 }), frame({ minWidth: 0, maxWidth: Infinity })]}>
                  {d.kind === 'payday' ? (
                    coin(Math.min(42, slot * 2.2))
                  ) : d.kind === 'today' ? (
                    <Circle modifiers={[foregroundStyle('clear'), strokeBorder({ shape: 'circle', content: flat ? '#FFFFFF' : c.ink, style: { lineWidth: 3.5 } }), frame({ width: 14, height: 14 })]} />
                  ) : (
                    // The rim keeps two bills in a row apart.
                    <Circle modifiers={[d.kind === 'bill' ? paint(c.ink, 'D9') : paint(c.dot, '4D'), frame({ width: size, height: size }), ...(d.kind === 'bill' && !flat ? [padding({ all: 1.5 }), strokeBorder({ shape: 'circle', content: c.bg, style: { lineWidth: 1.5 } })] : [])]} />
                  )}
                </ZStack>
                <Text modifiers={[font({ size: 14, weight: 'bold' }), paint(c.ink), lineLimit(1), minimumScaleFactor(0.8), ...words(17)]}>{d.top || ' '}</Text>
                <Text modifiers={[font({ size: 12, weight: 'semibold' }), paint(c.soft, 'B3'), lineLimit(1), minimumScaleFactor(0.8), ...words(15)]}>{d.under || ' '}</Text>
              </VStack>
            );
          })}
        </HStack>
      </VStack>
    );
  }

  const pale = [font({ size: 13.5, weight: 'semibold' }), paint('#A8E6C5', 'CC'), lineLimit(1), minimumScaleFactor(0.8)];
  const root = [fill, url, containerBackground('#174F36', 'widget')];
  if (!props.ready || !known) {
    return (
      <VStack alignment="leading" spacing={3} modifiers={root}>
        <Text modifiers={[font({ size: props.ready ? 34 : 19, weight: 'heavy' }), paint('#FFFFFF'), kerning(-0.6), lineLimit(2), minimumScaleFactor(0.6)]}>{props.ready ? props.total : 'Bills and payday'}</Text>
        <Text modifiers={[font({ size: 14.5, weight: 'bold' }), paint('#FFFFFF'), lineLimit(2)]}>{props.ready ? 'in bills, next 2 weeks' : ''}</Text>
        <Spacer minLength={0} />
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), paint('#A8E6C5', 'CC'), lineLimit(2)]}>{props.ready ? 'Set your payday in Money' : 'Open Money to set up your budget'}</Text>
      </VStack>
    );
  }
  return (
    <ZStack alignment="bottomTrailing" modifiers={root}>
      <VStack modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'bottomTrailing' }), offset({ x: 34, y: 34 })]}>{coin(60)}</VStack>
      <VStack alignment="leading" spacing={0} modifiers={[fill]}>
        <HStack alignment="lastTextBaseline" spacing={5} modifiers={[fixedSize({ horizontal: false, vertical: true }), frame({ height: 50 })]}>
          <Text modifiers={[font({ size: props.days === 0 ? 36 : 58, weight: 'heavy' }), paint('#FFFFFF'), kerning(-1.5), lineLimit(1), minimumScaleFactor(0.6)]}>{props.days === 0 ? 'Payday' : String(props.days)}</Text>
          {props.days > 0 ? <Text modifiers={[font({ size: 17, weight: 'bold' }), paint('#FFFFFF')]}>{props.days === 1 ? 'day' : 'days'}</Text> : null}
        </HStack>
        <Text modifiers={[font({ size: 15, weight: 'bold' }), paint('#FFFFFF'), padding({ top: 2 })]}>{props.days === 0 ? 'is today' : 'to payday'}</Text>
        <Spacer minLength={0} />
        {props.days > 0 ? <Text modifiers={pale}>{none ? 'No bills' : `${props.total} in bills`}</Text> : null}
        {props.days > 0 ? <Text modifiers={pale}>before then</Text> : null}
      </VStack>
    </ZStack>
  );
};

export default createWidget<BillsProps>('Bills', Bills, { ready: false, days: -1, payday: '', total: '', count: 0, next: [], line: [] });
