// Savings funds as stacks of ten coins: one for every tenth put away.
import { HStack, RoundedRectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { accessibilityHidden, containerBackground, font, foregroundStyle, frame, kerning, lineLimit, minimumScaleFactor, padding, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { SavingsProps } from './budget';

const Savings = (props: SavingsProps, environment: WidgetEnvironment<{ fund?: string }>) => {
  'widget';
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const paint = (color: string, see = 'FF') => foregroundStyle(flat ? `#FFFFFF${see}` : color);
  const ink = '#2A1C00';
  const root = [frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), widgetURL('daybook://money'), containerBackground('#FDEBCD', 'widget')];
  const picked = props.funds.find((f) => f.name === environment.configuration?.fund);
  const funds = picked ? [picked, ...props.funds.filter((f) => f !== picked)] : props.funds;
  type Fund = SavingsProps['funds'][number];
  const first = funds[0] as Fund | undefined;
  const text = (size: number, weight: 'semibold' | 'bold' | 'heavy', lines = 1) => [font({ size, weight }), paint(ink), lineLimit(lines), minimumScaleFactor(0.7)];

  if (!first) {
    return (
      <VStack alignment="leading" spacing={0} modifiers={root}>
        <Text modifiers={text(18, 'bold')}>Savings</Text>
        <Spacer minLength={4} />
        <Text modifiers={text(13.5, 'semibold', 3)}>{props.ready ? 'Add a savings fund in Money' : 'Open Money to set up your budget'}</Text>
      </VStack>
    );
  }

  const stack = (coins: number) => (
    <VStack spacing={1.2} modifiers={[accessibilityHidden(true)]}>
      {Array.from({ length: 10 }, (_, i) => {
        const on = 10 - i <= coins;
        return (
          <ZStack key={`coin${i}`} alignment="top" modifiers={[frame({ width: 38, height: 6.8 })]}>
            <RoundedRectangle cornerRadius={3.4} modifiers={[on ? paint('#C98A22') : paint('#F6DDB4', '26')]} />
            {on && !flat ? <RoundedRectangle cornerRadius={2.6} modifiers={[foregroundStyle('#F2B04A'), frame({ width: 38, height: 4.6 })]} /> : null}
          </ZStack>
        );
      })}
    </VStack>
  );

  if (environment.widgetFamily === 'systemMedium') {
    return (
      <HStack spacing={8} modifiers={root}>
        {funds.slice(0, 3).map((f) => (
          <VStack key={f.name} alignment="leading" spacing={0} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' })]}>
            <Text modifiers={text(13.5, 'bold')}>{f.name}</Text>
            <Text modifiers={text(19, 'heavy')}>{f.amount}</Text>
            <Spacer minLength={0} />
            {f.coins < 0 ? (
              <Text modifiers={text(12, 'semibold')}>put away</Text>
            ) : (
              <HStack alignment="bottom" spacing={7}>
                {stack(f.coins)}
                <Text modifiers={text(12, 'semibold', 2)}>{f.toGo === 'All there' ? f.toGo : f.of}</Text>
              </HStack>
            )}
          </VStack>
        ))}
      </HStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={0} modifiers={root}>
      <Text modifiers={text(15, 'bold')}>{first.name}</Text>
      <HStack alignment="bottom" spacing={6}>
        <VStack alignment="leading" spacing={0}>
          <Text modifiers={[...text(first.amount.length > 6 ? 21 : 25, 'heavy'), kerning(-0.6), padding({ top: 2 })]}>{first.amount}</Text>
          <Text modifiers={text(13, 'semibold')}>{first.of || 'put away'}</Text>
          <Spacer minLength={0} />
          <Text modifiers={text(14, 'bold', 2)}>{first.toGo.replace(' to go', '')}</Text>
          {first.toGo.endsWith(' to go') ? <Text modifiers={text(13, 'semibold')}>to go</Text> : null}
        </VStack>
        <Spacer minLength={0} />
        {first.coins < 0 ? null : stack(first.coins)}
      </HStack>
    </VStack>
  );
};

export default createWidget<SavingsProps, { fund?: string }>('Savings', Savings, { ready: false, funds: [] });
