// One week goal as a ring on the Lock Screen. Which one is chosen on the widget.
import { Gauge, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, gaugeStyle, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { WeekGoalsProps } from './planner';

const GoalRing = (props: WeekGoalsProps, environment: WidgetEnvironment<{ goal?: string }>) => {
  'widget';
  const goal = props.goals.find((g) => g.id === environment.configuration?.goal) ?? (props.goals[0] as WeekGoalsProps['goals'][number] | undefined);
  return (
    <Gauge
      value={goal ? Math.min(1, goal.count / goal.target) : 0}
      currentValueLabel={
        <VStack spacing={-2}>
          <Text modifiers={[font({ size: 18, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.6)]}>{goal ? `${goal.count}/${goal.target}` : '–'}</Text>
          <Text modifiers={[font({ size: 10, weight: 'semibold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{goal ? goal.name : 'goals'}</Text>
        </VStack>
      }
      modifiers={[gaugeStyle('circularCapacity'), widgetURL('daybook://planner/week'), containerBackground('clear', 'widget')]}
    />
  );
};

export default createWidget<WeekGoalsProps, { goal?: string }>('GoalRing', GoalRing, { goals: [], taps: [] });
