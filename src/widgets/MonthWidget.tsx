// The month, colored by its plans. Tap a day to open it.
import { Circle, HStack, Link, Spacer, Text, UnevenRoundedRectangle, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, layoutPriority, lineLimit, offset, padding, strokeBorder, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { MonthProps } from './planner';

const Month = (props: MonthProps, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const paint = (color: string, see = 'FF') => foregroundStyle(flat ? `#FFFFFF${see}` : color);
  const c = dark
    ? { bg: '#1C1E22', ink: '#F2F3F5', soft: '#A3A8B0', cell: '#2A2D33', today: '#F2F3F5', todayInk: '#16181C' }
    : { bg: '#FFFFFF', ink: '#16181C', soft: '#5B616B', cell: '#F1F2F4', today: '#16181C', todayInk: '#FFFFFF' };
  const tints = dark
    ? {
        amber: ['#4A3512', '#F7CE8B', '#F2B04A'], green: ['#1C442D', '#9BE8BA', '#7FD9A8'], pink: ['#55213A', '#FFB3CE', '#FF9CBF'], blue: ['#213566', '#BACDFF', '#8FB0FF'],
        purple: ['#362D68', '#D6C7FF', '#C7B2FF'], teal: ['#164541', '#8FE5DD', '#5FCFC5'], red: ['#572319', '#FFBAAD', '#FF8F7A'],
      }
    : {
        amber: ['#FFE3A6', '#4A3000', '#D97706'], green: ['#CDEEDC', '#0E4A2C', '#15803D'], pink: ['#F9C6D8', '#5E1236', '#BE185D'], blue: ['#CFDEFF', '#1E3A8A', '#1E3A8A'],
        purple: ['#CFC6F4', '#251C66', '#6248C2'], teal: ['#BFEAE5', '#0F3D3A', '#0F766E'], red: ['#FACFC8', '#6B1A10', '#C2321F'],
      };
  const weeks = Array.from({ length: Math.ceil(props.cells.length / 7) }, (_, i) => props.cells.slice(i * 7, i * 7 + 7));
  const wide = frame({ maxWidth: Infinity, maxHeight: Infinity });
  const r = weeks.length > 5 ? 11 : 13;

  return (
    <VStack alignment="leading" spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), widgetURL('daybook://planner/week'), containerBackground(c.bg, 'widget')]}>
      <HStack>
        <Text modifiers={[font({ size: 19, weight: 'bold' }), paint(c.ink)]}>{props.month}</Text>
        <Spacer />
        <Text modifiers={[font({ size: 13.5, weight: 'semibold' }), paint(c.soft, 'B3')]}>{props.left}</Text>
      </HStack>
      {/* A little wider than the words above it, so the first square starts right under them. */}
      <VStack spacing={0} modifiers={[padding({ horizontal: -2.5 })]}>
        <HStack spacing={0} modifiers={[padding({ top: 8, bottom: 3 })]}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <Text key={`name${i}`} modifiers={[font({ size: 11.5, weight: 'bold' }), paint(c.soft, 'B3'), frame({ maxWidth: Infinity })]}>{d}</Text>
          ))}
        </HStack>
        {weeks.map((week, row) => (
          <HStack key={`week${row}`} spacing={0}>
            {week.map((d) => {
              const plan = d.look === 'out' || d.look === 'free' ? null : tints[d.look];
              const left = d.from ? 0 : r;
              const right = d.into ? 0 : r;
              const ink = d.look === 'out' ? paint(`${c.soft}73`, '59') : d.today ? paint(c.todayInk) : plan ? paint(plan[1]) : d.past ? paint(c.soft, '99') : paint(c.ink);
              return (
                <Link key={d.date} destination={`daybook://day/${d.date}`}>
                  <ZStack modifiers={[wide, padding({ leading: d.from ? 0 : 2.5, trailing: d.into ? 0 : 2.5, vertical: 2.5 })]}>
                    {d.look === 'out' ? null : (
                      <UnevenRoundedRectangle
                        topLeadingRadius={left}
                        bottomLeadingRadius={left}
                        topTrailingRadius={right}
                        bottomTrailingRadius={right}
                        modifiers={[
                          d.today ? paint(c.today, '26') : plan ? paint(plan[0], '4D') : paint(c.cell, '14'),
                          ...(d.today && flat ? [strokeBorder({ shape: 'roundedRectangle', cornerRadius: r, content: '#FFFFFF', style: { lineWidth: 2 } })] : []),
                        ]}
                      />
                    )}
                    <Text modifiers={[font({ size: 15, weight: d.today || plan ? 'bold' : 'semibold' }), ink]}>{String(d.day)}</Text>
                    {d.today && plan ? <Circle modifiers={[paint(plan[dark ? 2 : 0]), frame({ width: 5, height: 5 }), offset({ y: 13 })]} /> : null}
                  </ZStack>
                </Link>
              );
            })}
          </HStack>
        ))}
      </VStack>
      <HStack spacing={7} modifiers={[padding({ top: 9 })]}>
        {props.next.title ? <Circle modifiers={[paint(tints[props.next.color][2]), frame({ width: 9, height: 9 })]} /> : null}
        <Text modifiers={[font({ size: 13.5, weight: 'semibold' }), paint(c.ink), lineLimit(1)]}>{props.next.title || 'Nothing planned'}</Text>
        <Spacer minLength={4} />
        <Text modifiers={[font({ size: 13, weight: 'medium' }), paint(c.soft, 'B3'), lineLimit(1), layoutPriority(1)]}>{props.next.when}</Text>
      </HStack>
    </VStack>
  );
};

export default createWidget<MonthProps>('Month', Month, { month: 'This month', left: '', cells: [], next: { title: 'Open DayBook once to start', when: '', color: 'purple' } });
