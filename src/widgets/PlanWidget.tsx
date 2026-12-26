// A button for Plan: its tile from Home, straight into the planner.
import { AccessoryWidgetBackground, HStack, Image, RoundedRectangle, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityLabel, containerBackground, font, foregroundStyle, frame, offset, padding, strokeBorder, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { PlanProps } from './data';

const PlanButton = (props: PlanProps, environment: WidgetEnvironment) => {
  'widget';
  const url = widgetURL('daybook://planner');
  if (environment.widgetFamily === 'accessoryCircular') {
    return (
      <ZStack modifiers={[url, containerBackground('clear', 'widget'), accessibilityLabel('Plan')]}>
        <AccessoryWidgetBackground />
        <Image systemName="calendar" modifiers={[font({ size: 24, weight: 'semibold' })]} />
      </ZStack>
    );
  }
  // iOS's tinted or clear Home Screen and StandBy: no background, and one color for everything, so only how see-through it is can tell things apart.
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const fill = flat ? { today: '#FFFFFF33', plan: '#FFFFFFA6', birthday: '#FFFFFF', none: '#FFFFFF2E' } : { today: '#16181C', plan: '#FFF3EA', birthday: '#FFE08A', none: '#FFB184' };
  const cells = props.cells.length === 20 ? props.cells : Array.from({ length: 20 }, () => ({ day: 0, look: 'none' as const }));
  return (
    <ZStack alignment="topLeading" modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), url, containerBackground('#FF8A4C', 'widget'), accessibilityLabel('Plan')]}>
      <VStack spacing={5} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'bottomTrailing' }), offset({ x: 7, y: 14 })]}>
        {[0, 1, 2, 3].map((row) => (
          <HStack key={`row${row}`} spacing={5}>
            {cells.slice(row * 5, row * 5 + 5).map((cell, i) => (
              <ZStack key={`cell${i}`} modifiers={[frame({ width: 23, height: 23 })]}>
                <RoundedRectangle cornerRadius={7.5} modifiers={[foregroundStyle(fill[cell.look]), ...(flat && cell.look === 'today' ? [strokeBorder({ shape: 'roundedRectangle', cornerRadius: 7.5, content: '#FFFFFF', style: { lineWidth: 1.5 } })] : [])]} />
                {cell.look === 'today' ? <Text modifiers={[font({ size: 12, weight: 'bold' }), foregroundStyle('#FFFFFF')]}>{String(cell.day)}</Text> : null}
              </ZStack>
            ))}
          </HStack>
        ))}
      </VStack>
      <Text modifiers={[font({ size: 20, weight: 'bold' }), foregroundStyle(flat ? '#FFFFFF' : '#1F1300'), padding({ leading: 16, top: 13 })]}>Plan</Text>
    </ZStack>
  );
};

export default createWidget<PlanProps>('Plan', PlanButton, { cells: [] });
