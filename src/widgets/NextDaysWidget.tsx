// Plans and birthdays in the next seven days, from today.
import { Capsule, HStack, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, layoutPriority, lineLimit, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { NextDaysProps } from './data';

const NextDays = (props: NextDaysProps, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  // iOS's tinted or clear Home Screen and StandBy: no background, and one color for everything, so only how see-through it is can tell things apart.
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const c = {
    bg: dark ? '#1C1E22' : '#FFFFFF',
    ...(flat ? { ink: '#FFFFFF', soft: '#FFFFFFB3', free: '#FFFFFFB3' } : dark ? { ink: '#F2F3F5', soft: '#A3A8B0', free: '#7FD9A8' } : { ink: '#16181C', soft: '#5B616B', free: '#15803D' }),
  };
  const dots = dark
    ? { amber: '#F2B866', green: '#7FD9A8', pink: '#FF9CBF', blue: '#8FB0FF', purple: '#C7B2FF', teal: '#5FCFC5', red: '#FF8F7A' }
    : { amber: '#D97706', green: '#15803D', pink: '#BE185D', blue: '#1E3A8A', purple: '#6248C2', teal: '#0F766E', red: '#C2321F' };
  const type = (size: number, weight: 'medium' | 'semibold' | 'bold', color: string) => [font({ size, weight }), foregroundStyle(color), lineLimit(1)];
  const fill = frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' });
  const large = environment.widgetFamily === 'systemLarge';
  type Day = NextDaysProps['days'][number];

  const plan = (it: Day['items'][number], key: string, withTime: boolean) => (
    <HStack key={key} spacing={7}>
      <Capsule modifiers={[foregroundStyle(flat ? '#FFFFFFD9' : dots[it.color]), frame({ width: 4, height: 17 })]} />
      <Text modifiers={[...type(14.5, 'semibold', c.ink), layoutPriority(1)]}>{it.title}</Text>
      {withTime && it.time !== 'All day' ? <Text modifiers={[...type(12.5, 'medium', c.soft), layoutPriority(2)]}>{it.time}</Text> : null}
    </HStack>
  );

  const head = (
    <HStack>
      <Text modifiers={type(15, 'bold', c.ink)}>Next 7 days</Text>
      <Spacer />
      <Text modifiers={type(13, 'medium', c.soft)}>{props.count === 0 ? 'All free' : props.count === 1 ? '1 plan' : `${props.count} plans`}</Text>
    </HStack>
  );

  if (large) {
    return (
      <VStack alignment="leading" spacing={4} modifiers={[fill, widgetURL('daybook://planner/week'), containerBackground(c.bg, 'widget')]}>
        {head}
        {props.days.map((d) => (
          <Link key={d.date} destination={`daybook://day/${d.date}`}>
            <HStack spacing={10} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' })]}>
              <VStack alignment="leading" spacing={0} modifiers={[frame({ width: 40, alignment: 'leading' })]}>
                <Text modifiers={type(10.5, 'bold', c.soft)}>{d.name.toUpperCase()}</Text>
                <Text modifiers={type(17, 'bold', c.ink)}>{String(d.day)}</Text>
              </VStack>
              {d.items.length === 0 ? (
                <Text modifiers={type(13.5, 'semibold', c.free)}>Free</Text>
              ) : d.items.length === 1 ? (
                plan(d.items[0], 'only', true)
              ) : (
                <HStack spacing={12}>
                  {d.items.slice(0, 2).map((it, i) => plan(it, `p${i}`, false))}
                  {d.items.length > 2 ? <Text modifiers={type(13, 'semibold', c.soft)}>{`+${d.items.length - 2}`}</Text> : null}
                </HStack>
              )}
              <Spacer minLength={0} />
            </HStack>
          </Link>
        ))}
      </VStack>
    );
  }

  const rows = props.days.flatMap((d) => d.items.map((it) => ({ d, it }))).slice(0, 4);
  return (
    <VStack alignment="leading" spacing={7} modifiers={[fill, widgetURL('daybook://planner/week'), containerBackground(c.bg, 'widget')]}>
      {head}
      {rows.length === 0 ? <Text modifiers={type(14.5, 'medium', c.soft)}>Nothing planned</Text> : null}
      {rows.map(({ d, it }, i) => (
        <Link key={`${d.date}:${i}`} destination={`daybook://day/${d.date}`}>
          <HStack spacing={8} modifiers={[frame({ maxWidth: Infinity, alignment: 'leading' })]}>
            <Text modifiers={[...type(13, 'bold', c.soft), frame({ width: 50, alignment: 'leading' })]}>{d.name === 'Today' ? 'Today' : `${d.name} ${d.day}`}</Text>
            {plan(it, 'plan', true)}
            <Spacer minLength={0} />
          </HStack>
        </Link>
      ))}
    </VStack>
  );
};

export default createWidget<NextDaysProps>('NextDays', NextDays, { days: [], count: 0 });
