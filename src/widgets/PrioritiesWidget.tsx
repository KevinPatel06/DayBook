// Open tasks, Now first. A tick works right here; DayBook catches up when it opens.
import { Button, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { accessibilityLabel, buttonStyle, containerBackground, font, foregroundStyle, frame, layoutPriority, lineLimit, strikethrough, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { PrioritiesProps } from './data';

const Priorities = (props: PrioritiesProps, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  // iOS's tinted or clear Home Screen and StandBy: no background, and one color for everything, so only how see-through it is can tell things apart.
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const c = {
    bg: dark ? '#1C1E22' : '#FFFFFF',
    ...(flat
      ? { ink: '#FFFFFF', soft: '#FFFFFFB3', ring: '#FFFFFF80', now: '#FFFFFF' }
      : dark
        ? { ink: '#F2F3F5', soft: '#A3A8B0', ring: '#6B717B', now: '#F2B04A' }
        : { ink: '#16181C', soft: '#5B616B', ring: '#9AA0A9', now: '#D97706' }),
  };
  const type = (size: number, weight: 'medium' | 'semibold' | 'bold', color: string) => [font({ size, weight }), foregroundStyle(color), lineLimit(1)];
  const large = environment.widgetFamily === 'systemLarge';
  const rows = props.tasks.slice(0, large ? 7 : 3);
  const left = props.tasks.length + props.more - props.done.length;
  return (
    <VStack alignment="leading" spacing={large ? 12 : 9} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), widgetURL('daybook://planner/priorities'), containerBackground(c.bg, 'widget')]}>
      <HStack>
        <Text modifiers={type(15, 'bold', c.ink)}>Priorities</Text>
        <Spacer />
        <Text modifiers={type(13, 'medium', c.soft)}>{left === 0 ? 'All done' : `${left} open`}</Text>
      </HStack>
      {rows.length === 0 ? <Text modifiers={type(14.5, 'medium', c.soft)}>Nothing for now or soon</Text> : null}
      {rows.map((t) => {
        const done = props.done.includes(t.id);
        return (
          <HStack key={t.id} spacing={9}>
            <Button target={`task:${t.id}`} onPress={() => ({ done: done ? props.done.filter((id) => id !== t.id) : [...props.done, t.id] })} modifiers={[buttonStyle('plain'), accessibilityLabel(`${t.title}, ${done ? 'done' : 'not done'}`)]}>
              <Image systemName={done ? 'checkmark.circle.fill' : 'circle'} modifiers={[font({ size: 21, weight: 'medium' }), foregroundStyle(done ? c.ink : t.now ? c.now : c.ring), frame({ width: 24, height: 24 })]} />
            </Button>
            <Text modifiers={[...type(15, 'semibold', done ? c.soft : c.ink), layoutPriority(1), ...(done ? [strikethrough({ isActive: true, pattern: 'solid' })] : [])]}>{t.title}</Text>
            {t.due && !done ? <Text modifiers={[...type(12.5, 'medium', c.soft), layoutPriority(2)]}>{t.due}</Text> : null}
            <Spacer minLength={0} />
          </HStack>
        );
      })}
    </VStack>
  );
};

export default createWidget<PrioritiesProps>('Priorities', Priorities, { tasks: [], more: 0, done: [] });
