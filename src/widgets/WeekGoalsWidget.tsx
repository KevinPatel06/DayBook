// This week's goals as blocks. In the wide one, tapping the outlined box ticks today's, or the latest one missed.
import { Button, HStack, Image, RoundedRectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityHidden, accessibilityLabel, buttonStyle, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, strokeBorder, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { WeekGoalsProps } from './planner';

const WeekGoals = (props: WeekGoalsProps, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const paint = (color: string, see = 'FF') => foregroundStyle(flat ? `#FFFFFF${see}` : color);
  const c = dark ? { bg: '#1C1E22', ink: '#F2F3F5', soft: '#A3A8B0' } : { bg: '#FFFFFF', ink: '#16181C', soft: '#5B616B' };
  const looks = {
    gym: { on: '#FF8A4C', off: dark ? '#46302A' : '#FFE3D5', check: '#1F1300' },
    cardio: { on: '#4E8DF5', off: dark ? '#26344F' : '#DCE8FD', check: '#FFFFFF' },
    trading: { on: dark ? '#2FA56D' : '#1E8A57', off: dark ? '#1F3A2E' : '#D5EBDF', check: '#FFFFFF' },
  };
  type Goal = WeekGoalsProps['goals'][number];

  const tapped = (g: Goal) => props.taps.filter((t) => t.goal === g.id);
  const count = (g: Goal) => g.count + tapped(g).length;
  const lit = (g: Goal) => Math.min(g.target, count(g));
  const total = props.goals.reduce((n, g) => n + lit(g), 0);
  const all = props.goals.reduce((n, g) => n + g.target, 0);
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' });

  if (props.goals.length === 0) {
    return (
      <VStack alignment="leading" spacing={0} modifiers={[fill, widgetURL('daybook://planner/settings'), containerBackground(c.bg, 'widget')]}>
        <Text modifiers={[font({ size: 18, weight: 'bold' }), paint(c.ink)]}>Week goals</Text>
        <Spacer minLength={4} />
        <Text modifiers={[font({ size: 13.5, weight: 'medium' }), paint(c.soft, 'B3'), lineLimit(3)]}>{"Set them in Plan's settings"}</Text>
      </VStack>
    );
  }

  if (environment.widgetFamily === 'systemMedium') {
    const most = Math.max(...props.goals.map((g) => g.target));
    const gap = most > 5 ? 4 : 6;
    const size = Math.min(29, Math.floor((170 - (most - 1) * gap) / most));
    return (
      <VStack alignment="leading" spacing={props.goals.length < 3 ? 18 : 0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }), widgetURL('daybook://planner/week'), containerBackground(c.bg, 'widget')]}>
        {props.goals.flatMap((g, row) => {
          const look = looks[g.id];
          const shape = { shape: 'roundedRectangle' as const, cornerRadius: size * 0.31 };
          const taps = tapped(g);
          const next = g.open[taps.length] as Goal['open'][number] | undefined;
          const line = (
            <HStack key={g.id} spacing={0}>
              <Text modifiers={[font({ size: 16, weight: 'bold' }), paint(c.ink), lineLimit(1), minimumScaleFactor(0.8), frame({ width: 70, alignment: 'leading' })]}>{g.name}</Text>
              <HStack spacing={gap}>
                {Array.from({ length: g.target }, (_, i) => {
                  const on = i < lit(g);
                  const canTick = i === lit(g) && !!next;
                  const canUndo = on && i === lit(g) - 1 && taps.length > 0;
                  const box = (
                    <ZStack modifiers={[frame({ width: size, height: size })]}>
                      <RoundedRectangle cornerRadius={shape.cornerRadius} modifiers={[on ? paint(look.on, '59') : paint(look.off, '1F'), ...(canTick ? [strokeBorder({ ...shape, content: flat ? '#FFFFFFB3' : look.on, style: { lineWidth: 2 } })] : [])]} />
                      {on ? <Image systemName="checkmark" modifiers={[font({ size: size * 0.5, weight: 'heavy' }), paint(look.check)]} /> : null}
                    </ZStack>
                  );
                  if (canTick) {
                    return (
                      <Button key={`box${i}`} target={`${g.id}:tick`} onPress={() => ({ taps: [...props.taps, { key: next.key, date: next.date, on: true, at: Date.now(), goal: g.id }] })} modifiers={[buttonStyle('plain'), accessibilityLabel(`Tick ${g.name} for ${next.day}`)]}>
                        {box}
                      </Button>
                    );
                  }
                  if (canUndo) {
                    return (
                      <Button key={`box${i}`} target={`${g.id}:undo`} onPress={() => ({ taps: props.taps.filter((t) => t !== taps[taps.length - 1]) })} modifiers={[buttonStyle('plain'), accessibilityLabel(`Untick ${g.name}`)]}>
                        {box}
                      </Button>
                    );
                  }
                  return <ZStack key={`box${i}`} modifiers={[accessibilityHidden(true)]}>{box}</ZStack>;
                })}
              </HStack>
              <Spacer minLength={4} />
              <Text modifiers={[font({ size: 13, weight: 'semibold' }), paint(c.soft, 'B3'), lineLimit(1)]}>{count(g) > g.target ? `${count(g)} done` : `${count(g)} of ${g.target}`}</Text>
            </HStack>
          );
          return row === 0 || props.goals.length < 3 ? [line] : [<Spacer key={`gap${g.id}`} minLength={0} />, line];
        })}
      </VStack>
    );
  }

  const tallest = Math.max(...props.goals.map((g) => g.target));
  const between = tallest > 7 ? 2 : 3.5;
  const block = Math.min(12.5, (72 - (tallest - 1) * between) / tallest);
  return (
    <VStack alignment="leading" spacing={0} modifiers={[fill, widgetURL('daybook://planner/week'), containerBackground(c.bg, 'widget')]}>
      <HStack alignment="lastTextBaseline" spacing={5}>
        <Text modifiers={[font({ size: 22, weight: 'heavy' }), paint(c.ink), lineLimit(1)]}>{total === all ? 'All done' : String(total)}</Text>
        {total === all ? null : <Text modifiers={[font({ size: 12, weight: 'semibold' }), paint(c.soft, 'B3'), lineLimit(1), minimumScaleFactor(0.8)]}>{`of ${all} this week`}</Text>}
      </HStack>
      <Spacer minLength={0} />
      <HStack alignment="bottom" spacing={6}>
        {props.goals.map((g) => (
          <VStack key={g.id} spacing={between} modifiers={[frame({ maxWidth: Infinity }), accessibilityLabel(`${g.name}: ${count(g)} of ${g.target}`)]}>
            {Array.from({ length: g.target }, (_, i) => (
              <RoundedRectangle key={`block${i}`} cornerRadius={Math.min(4.5, block / 2.5)} modifiers={[g.target - i <= lit(g) ? paint(looks[g.id].on) : paint(looks[g.id].off, '33'), frame({ height: block })]} />
            ))}
            <Text modifiers={[font({ size: 11, weight: 'semibold' }), paint(c.soft, 'B3'), lineLimit(1), minimumScaleFactor(0.7), frame({ height: 14 })]}>{g.name}</Text>
          </VStack>
        ))}
      </HStack>
    </VStack>
  );
};

export default createWidget<WeekGoalsProps>('WeekGoals', WeekGoals, { goals: [], taps: [] });
