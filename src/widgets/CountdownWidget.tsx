// Days until a plan: one the owner picked by holding down on the widget, or whatever comes next.
// `flat` is iOS's tinted or clear Home Screen, the Lock Screen and StandBy: the background goes away and colors all
// turn into one, so what's left to tell things apart is how see-through they are.
import { Circle, Gauge, HStack, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { accessibilityHidden, background, containerBackground, fixedSize, font, foregroundStyle, frame, gaugeStyle, kerning, lineLimit, minimumScaleFactor, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { CountdownProps } from './planner';

const Countdown = (props: CountdownProps, environment: WidgetEnvironment<{ plan?: string }>) => {
  'widget';
  const family = environment.widgetFamily;
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const paint = (color: string, see = 'FF') => foregroundStyle(flat ? `#FFFFFF${see}` : color);
  type Item = CountdownProps['items'][number];

  const picked = props.items.find((i) => i.name === environment.configuration?.plan);
  const items = picked ? [picked, ...props.items.filter((i) => i !== picked)] : props.items;
  const first = items[0] as Item | undefined;
  const url = widgetURL(first ? `daybook://day/${first.date}` : 'daybook://add');
  const unit = (n: number) => (n === 1 ? 'day' : 'days');

  if (family === 'accessoryCircular') {
    return (
      <Gauge
        value={first ? Math.min(1, first.days / 30) : 0}
        currentValueLabel={
          <VStack spacing={-2}>
            <Text modifiers={[font({ size: first?.days === 0 ? 14 : 19, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.6)]}>{first ? (first.days === 0 ? 'Today' : String(first.days)) : '–'}</Text>
            {first && first.days > 0 ? <Text modifiers={[font({ size: 10, weight: 'semibold' })]}>{unit(first.days)}</Text> : null}
          </VStack>
        }
        modifiers={[gaugeStyle('circularCapacity'), url, containerBackground('clear', 'widget')]}
      />
    );
  }

  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' });
  if (!first) {
    return (
      <VStack alignment="leading" spacing={0} modifiers={[padding({ all: 16 }), fill, url, containerBackground('#CFC6F4', 'widget')]}>
        <Text modifiers={[font({ size: 20, weight: 'bold' }), paint('#251C66'), lineLimit(2)]}>No plans ahead</Text>
        <Spacer minLength={4} />
        <Text modifiers={[font({ size: 13.5, weight: 'semibold' }), paint('#251C66', 'B3'), lineLimit(3)]}>Add one and it counts down here</Text>
      </VStack>
    );
  }

  if (family === 'systemMedium') {
    const looks = [
      { bg: '#CFC6F4', ink: '#251C66', see: '38' },
      { bg: '#F9C6D8', ink: '#5E1236', see: '26' },
      { bg: '#B9DDF3', ink: '#0E2F47', see: '14' },
    ];
    return (
      <HStack spacing={0} modifiers={[fill, url, containerBackground('#CFC6F4', 'widget')]}>
        {items.slice(0, 3).map((it, i) => (
          <Link key={it.name} destination={`daybook://day/${it.date}`}>
            <VStack
              alignment="leading"
              spacing={0}
              modifiers={[padding({ leading: 14, trailing: 8, top: 14, bottom: 14 }), frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }), background(flat ? `#FFFFFF${looks[i].see}` : looks[i].bg)]}>
              <Text modifiers={[font({ size: it.days === 0 ? 27 : it.days > 99 ? 38 : 44, weight: 'heavy' }), paint(looks[i].ink), kerning(-1), lineLimit(1), minimumScaleFactor(0.6), fixedSize({ horizontal: false, vertical: true }), frame({ height: 46, alignment: 'leading' })]}>{it.days === 0 ? 'Today' : String(it.days)}</Text>
              {it.days > 0 ? <Text modifiers={[font({ size: 13.5, weight: 'semibold' }), paint(looks[i].ink)]}>{unit(it.days)}</Text> : null}
              <Spacer minLength={2} />
              <Text modifiers={[font({ size: 14.5, weight: 'bold' }), paint(looks[i].ink), lineLimit(2), minimumScaleFactor(0.85)]}>{it.title}</Text>
              <Text modifiers={[font({ size: 12.5, weight: 'semibold' }), paint(looks[i].ink, 'CC'), lineLimit(1), minimumScaleFactor(0.8)]}>{it.when.replace('Today, ', '')}</Text>
            </VStack>
          </Link>
        ))}
      </HStack>
    );
  }

  // A dot a day for the last thirty days. A long name gets two lines, and smaller dots to make room.
  const long = first.title.length > 16;
  const across = long ? 15 : 10;
  const dot = long ? 5.4 : 8.2;
  const gap = long ? 2.4 : 3.7;
  const dots = first.days > 0 && first.days <= 30;
  return (
    <VStack alignment="leading" spacing={0} modifiers={[padding({ all: 16 }), fill, url, containerBackground('#CFC6F4', 'widget')]}>
      <HStack alignment="lastTextBaseline" spacing={5} modifiers={[fixedSize({ horizontal: false, vertical: true }), frame({ height: 50 })]}>
        <Text modifiers={[font({ size: first.days === 0 ? 38 : first.days > 99 ? 48 : 58, weight: 'heavy' }), paint('#251C66'), kerning(-1.5), lineLimit(1), minimumScaleFactor(0.6)]}>{first.days === 0 ? 'Today' : String(first.days)}</Text>
        {first.days > 0 ? <Text modifiers={[font({ size: 17, weight: 'bold' }), paint('#251C66')]}>{unit(first.days)}</Text> : null}
      </HStack>
      <Text modifiers={[font({ size: 14.5, weight: 'bold' }), paint('#251C66'), lineLimit(2), minimumScaleFactor(0.85), padding({ top: 2 })]}>{first.title}</Text>
      <Spacer minLength={0} />
      {dots ? (
        <VStack alignment="leading" spacing={gap} modifiers={[accessibilityHidden(true)]}>
          {Array.from({ length: 30 / across }, (_, row) => (
            <HStack key={`row${row}`} spacing={gap}>
              {Array.from({ length: across }, (_x, i) => (
                <Circle key={`dot${i}`} modifiers={[row * across + i < 30 - first.days ? paint('#B3A6EA', '40') : paint('#6248C2'), frame({ width: dot, height: dot })]} />
              ))}
            </HStack>
          ))}
        </VStack>
      ) : (
        <Text modifiers={[font({ size: 13.5, weight: 'semibold' }), paint('#251C66', 'CC'), lineLimit(1), minimumScaleFactor(0.8)]}>{first.when.replace('Today, ', '')}</Text>
      )}
    </VStack>
  );
};

export default createWidget<CountdownProps, { plan?: string }>('Countdown', Countdown, {
  items: [{ name: 'Weekend away', title: 'Weekend away', days: 16, when: 'Fri', date: '2030-01-01', color: 'purple' }],
});
