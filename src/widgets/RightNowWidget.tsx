// What this part of the day holds, to tick off right here. DayBook catches up when it opens.
import { Button, Capsule, Circle, HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityHidden, accessibilityLabel, buttonStyle, containerBackground, contentShape, font, foregroundStyle, frame, layoutPriority, lineLimit, minimumScaleFactor, shapes, strikethrough, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { RightNowProps } from './planner';

const RightNow = (props: RightNowProps, environment: WidgetEnvironment) => {
  'widget';
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const paint = (color: string, see = 'FF') => foregroundStyle(flat ? `#FFFFFF${see}` : color);
  type Item = RightNowProps['items'][number];

  const tapOf = (it: Item) => props.taps.find((t) => t.key === it.key);
  const isDone = (it: Item) => tapOf(it)?.on ?? it.done;
  const flip = (it: Item) => () => ({ taps: tapOf(it) ? props.taps.filter((t) => t.key !== it.key) : [...props.taps, { key: it.key, date: props.date, on: !it.done, at: Date.now() }] });
  const done = props.items.filter(isDone).length;
  const root = [frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), widgetURL('daybook://planner'), containerBackground('#16181C', 'widget')];
  const soft = paint('#B4B9C1', 'B3');

  /** Nothing to tick: what there is instead, along the bottom. */
  const idle = (size: number) => <Text modifiers={[font({ size, weight: 'bold' }), paint('#FFFFFF'), lineLimit(3), minimumScaleFactor(0.75)]}>{props.note}</Text>;
  const moon = props.part === "Day's done" ? <Image systemName="moon.fill" modifiers={[font({ size: 15, weight: 'semibold' }), paint('#F2B04A'), accessibilityHidden(true)]} /> : null;

  if (environment.widgetFamily === 'systemMedium') {
    // Moves along as things get ticked, keeping the last one in sight in case that was a slip.
    const open = props.items.findIndex((it) => !isDone(it));
    const from = Math.max(0, Math.min(props.items.length - 3, (open < 0 ? props.items.length : open) - 1));
    const rows = props.items.slice(from, from + 3);
    return (
      <VStack alignment="leading" spacing={0} modifiers={root}>
        <HStack spacing={7} modifiers={[frame({ height: 20 })]}>
          <Text modifiers={[font({ size: 16, weight: 'bold' }), paint('#FFFFFF'), lineLimit(1)]}>{props.part}</Text>
          {props.until ? <Text modifiers={[font({ size: 14, weight: 'medium' }), soft, lineLimit(1)]}>{props.until}</Text> : null}
          <Spacer />
          {props.items.length > 0 ? (
            <HStack spacing={4} modifiers={[frame({ width: 84, height: 6 }), accessibilityLabel(`${done} of ${props.items.length} done`)]}>
              {props.items.map((it, i) => (
                <Capsule key={it.key} modifiers={[i < done ? paint('#FF8A4C') : paint('#3A3E46', '40')]} />
              ))}
            </HStack>
          ) : (
            moon
          )}
        </HStack>
        <Spacer minLength={6} />
        {rows.length === 0 ? idle(24) : null}
        <VStack alignment="leading" spacing={rows.length > 2 ? 8 : 12}>
          {rows.map((it) => {
            const on = isDone(it);
            return (
              <Button key={it.key} target={`tick:${it.key}`} onPress={flip(it)} modifiers={[buttonStyle('plain'), accessibilityLabel(`${it.title}, ${on ? 'done' : 'not done'}`)]}>
                <HStack spacing={11} modifiers={[contentShape(shapes.rectangle())]}>
                  <Image systemName={on ? 'checkmark.circle.fill' : 'circle'} modifiers={[font({ size: 23, weight: 'medium' }), on ? paint('#FF8A4C') : paint('#7C828C', '99'), frame({ width: 25, height: 25 })]} />
                  <Text modifiers={[font({ size: 16, weight: 'semibold' }), on ? soft : paint('#FFFFFF'), lineLimit(1), layoutPriority(1), ...(on ? [strikethrough({ isActive: true, pattern: 'solid' })] : [])]}>{it.title}</Text>
                  <Spacer minLength={0} />
                </HStack>
              </Button>
            );
          })}
        </VStack>
        {rows.length === 1 || rows.length === 2 ? <Spacer minLength={0} /> : null}
      </VStack>
    );
  }

  const next = props.items.find((it) => !isDone(it));
  const lastTap = props.items.find((it) => it.key === props.taps[props.taps.length - 1]?.key);
  const title = next ? next.title : 'All done';
  const big = (bg: string, icon: string) => (
    <ZStack modifiers={[frame({ width: 48, height: 48 })]}>
      <Circle modifiers={[paint(bg, '40')]} />
      <Image systemName="checkmark" modifiers={[font({ size: 23, weight: 'heavy' }), paint(icon)]} />
    </ZStack>
  );
  return (
    <VStack alignment="leading" spacing={3} modifiers={root}>
      <HStack spacing={4}>
        <Text modifiers={[font({ size: 14, weight: 'semibold' }), soft, lineLimit(1), minimumScaleFactor(0.8)]}>{next ? 'Right now' : [props.part, props.until].filter(Boolean).join(' ')}</Text>
        <Spacer minLength={0} />
        {moon}
      </HStack>
      {props.items.length > 0 ? <Text modifiers={[font({ size: title.length <= 9 ? 22 : 18, weight: 'bold' }), paint('#FFFFFF'), lineLimit(2), minimumScaleFactor(0.8)]}>{title}</Text> : null}
      <Spacer minLength={0} />
      {props.items.length === 0 ? idle(20) : null}
      {props.items.length > 0 ? (
        <HStack alignment="bottom">
          <Text modifiers={[font({ size: 13, weight: 'semibold' }), soft, lineLimit(1)]}>{`${done} of ${props.items.length}`}</Text>
          <Spacer minLength={4} />
          {next ? (
            <Button target={`tick:${next.key}`} onPress={flip(next)} modifiers={[buttonStyle('plain'), accessibilityLabel(`Tick ${next.title}`)]}>
              {big('#FF8A4C', '#1F1300')}
            </Button>
          ) : lastTap ? (
            // Tapping again takes the last tick back.
            <Button target="undo" onPress={flip(lastTap)} modifiers={[buttonStyle('plain'), accessibilityLabel(`Untick ${lastTap.title}`)]}>
              {big('#7FE0B0', '#0C2E1D')}
            </Button>
          ) : (
            big('#7FE0B0', '#0C2E1D')
          )}
        </HStack>
      ) : null}
    </VStack>
  );
};

export default createWidget<RightNowProps>('RightNow', RightNow, { date: '2030-01-01', part: 'Right now', until: '', items: [], note: 'Open DayBook once to start', taps: [] });
