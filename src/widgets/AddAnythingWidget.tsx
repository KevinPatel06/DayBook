// "Add anything" on the Home Screen. iOS lets no widget take typing, so the box opens DayBook with the keyboard up.
// What was typed and not saved yet is listed here with Save all, and expenses you log often are one tap.
// Everything inside the function runs in the widget, away from DayBook: it can't use anything declared outside it.
import { Button, HStack, Image, Link, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { background, buttonStyle, containerBackground, font, foregroundStyle, frame, layoutPriority, lineLimit, padding, shapes, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { type WidgetEnvironment, createWidget } from 'expo-widgets';

import type { AddProps, Usual } from './data';

const AddAnything = (props: AddProps, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  // iOS's tinted or clear Home Screen and StandBy: no background, and one color for everything, so only how see-through it is can tell things apart.
  const bare = (environment as { showsContainerBackground?: boolean }).showsContainerBackground === false;
  const flat = bare || (environment.widgetRenderingMode ?? 'fullColor') !== 'fullColor';
  const c = flat
    ? { field: '#FFFFFF26', ink: '#FFFFFF', soft: '#FFFFFFB3', go: '#FFFFFF59', goInk: '#FFFFFF', warn: '#FFFFFF', plus: '#FFFFFF40', plusInk: '#FFFFFF', done: '#FFFFFF' }
    : dark
      ? { field: '#2A2D33', ink: '#F2F3F5', soft: '#A3A8B0', go: '#FF8A4C', goInk: '#1F1300', warn: '#FFB48A', plus: '#F2F3F5', plusInk: '#1C1E22', done: '#7FD9A8' }
      : { field: '#EDEFF2', ink: '#16181C', soft: '#5B616B', go: '#FF8A4C', goInk: '#1F1300', warn: '#B4410A', plus: '#16181C', plusInk: '#FFFFFF', done: '#15803D' };
  const large = environment.widgetFamily === 'systemLarge';
  const icons = { expense: 'dollarsign', plan: 'calendar', task: 'flag.fill', note: 'note.text' } as const;
  const type = (size: number, weight: 'medium' | 'semibold' | 'bold', color: string) => [font({ size, weight }), foregroundStyle(color), lineLimit(1)];
  const things = (n: number) => `${n} ${n === 1 ? 'thing' : 'things'}`;
  const undo = (onPress: () => Partial<AddProps>, target: string) => (
    <Button target={target} onPress={onPress} modifiers={[buttonStyle('plain')]}>
      <Text modifiers={[...type(13, 'semibold', c.ink), padding({ horizontal: 12, vertical: 7 }), background(c.field, shapes.capsule())]}>Undo</Text>
    </Button>
  );

  const canSave = props.ready > 0 && props.saveAt === 0;
  const box = (
    <HStack spacing={8}>
      <Link destination="daybook://add">
        <HStack spacing={8} modifiers={[padding({ leading: 14, trailing: 7 }), frame({ maxWidth: Infinity }), frame({ height: 44 }), background(c.field, shapes.roundedRectangle({ cornerRadius: 15 }))]}>
          <Text modifiers={type(15, 'medium', c.soft)}>{props.total > 0 && props.saveAt === 0 ? 'Keep writing' : 'Add anything'}</Text>
          <Spacer />
          <Image systemName="plus" modifiers={[font({ size: 14, weight: 'bold' }), foregroundStyle(c.plusInk), frame({ width: 30, height: 30 }), background(c.plus, shapes.roundedRectangle({ cornerRadius: 11 }))]} />
        </HStack>
      </Link>
      {canSave ? (
        <Button target="save" onPress={() => ({ saveAt: Date.now() })} modifiers={[buttonStyle('plain')]}>
          <Text modifiers={[...type(15, 'bold', c.goInk), padding({ horizontal: 15 }), frame({ height: 44 }), background(c.go, shapes.roundedRectangle({ cornerRadius: 15 }))]}>
            {props.ready === props.total ? (props.total > 1 ? `Save all ${props.total}` : 'Save') : `Save ${props.ready} of ${props.total}`}
          </Text>
        </Button>
      ) : null}
    </HStack>
  );

  const shown = props.items.slice(0, large ? 5 : 2);
  const hidden = props.total - shown.length;
  const caught = (
    <VStack alignment="leading" spacing={large ? 10 : 5}>
      {shown.map((it, i) => (
        <HStack key={`item${i}`} spacing={9}>
          <Image systemName={icons[it.kind]} modifiers={[font({ size: large ? 13 : 11, weight: 'semibold' }), foregroundStyle(c.ink), frame({ width: large ? 32 : 24, height: large ? 32 : 24 }), background(c.field, shapes.roundedRectangle({ cornerRadius: large ? 11 : 8 }))]} />
          {large ? (
            <VStack alignment="leading" spacing={1}>
              <Text modifiers={type(15, 'semibold', c.ink)}>{it.title}</Text>
              <Text modifiers={type(12.5, 'medium', it.ok ? c.soft : c.warn)}>{it.detail}</Text>
            </VStack>
          ) : (
            <HStack spacing={7}>
              <Text modifiers={[...type(14, 'semibold', c.ink), layoutPriority(1)]}>{it.title}</Text>
              <Text modifiers={type(12.5, 'medium', it.ok ? c.soft : c.warn)}>{it.detail}</Text>
            </HStack>
          )}
          <Spacer minLength={0} />
          {!large && hidden > 0 && i === shown.length - 1 ? <Text modifiers={[...type(12.5, 'semibold', c.soft), layoutPriority(2)]}>{`+${hidden}`}</Text> : null}
        </HStack>
      ))}
      {large && hidden > 0 ? <Text modifiers={type(12.5, 'medium', c.soft)}>{`and ${hidden} more`}</Text> : null}
    </VStack>
  );

  const note = (title: string, onUndo: () => Partial<AddProps>, target: string) => (
    <HStack spacing={9}>
      <Image systemName="checkmark.circle.fill" modifiers={[font({ size: 20, weight: 'semibold' }), foregroundStyle(c.done)]} />
      <VStack alignment="leading" spacing={1}>
        <Text modifiers={type(14, 'semibold', c.ink)}>{title}</Text>
        <Text modifiers={type(12, 'medium', c.soft)}>Goes in when DayBook opens</Text>
      </VStack>
      <Spacer minLength={4} />
      {undo(onUndo, target)}
    </HStack>
  );

  const add = (u: Usual) => (
    <Button key={u.id} target={`usual:${u.id}`} onPress={() => ({ taps: [...props.taps, { ...u, key: `${u.id}:${Date.now()}`, at: Date.now() }] })} modifiers={[buttonStyle('plain')]}>
      <HStack spacing={6} modifiers={[padding({ horizontal: 11 }), large ? frame({ maxWidth: Infinity }) : frame({ maxWidth: Infinity, maxHeight: Infinity }), ...(large ? [frame({ height: 42 })] : []), background(c.field, shapes.roundedRectangle({ cornerRadius: large ? 14 : 12 }))]}>
        <Text modifiers={type(large ? 15 : 13.5, 'semibold', c.ink)}>{u.label}</Text>
        {large ? <Spacer /> : null}
        {large ? <Image systemName="plus" modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle(c.soft)]} /> : null}
      </HStack>
    </Button>
  );

  const lastTap = props.taps[props.taps.length - 1];
  const usuals = props.usuals.slice(0, large || !lastTap ? 4 : 2);
  const quick = (
    <VStack alignment="leading" spacing={8}>
      {lastTap ? note(props.taps.length > 1 ? `${things(props.taps.length)} added` : `${lastTap.label} added`, () => ({ taps: props.taps.slice(0, -1) }), 'undo-tap') : null}
      {usuals.length === 0 ? (
        lastTap ? null : <Text modifiers={[font({ size: 14, weight: 'medium' }), foregroundStyle(c.soft), lineLimit(2)]}>coffee 5, dinner with Sam Fri 7, call the dentist</Text>
      ) : large ? (
        <VStack spacing={8}>{usuals.map(add)}</VStack>
      ) : (
        <VStack spacing={8}>
          <HStack spacing={8}>{usuals.slice(0, 2).map(add)}</HStack>
          {usuals.length > 2 ? <HStack spacing={8}>{usuals.slice(2).map(add)}</HStack> : null}
        </VStack>
      )}
    </VStack>
  );

  return (
    <VStack alignment="leading" spacing={large ? 14 : 10} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), widgetURL('daybook://add'), containerBackground(dark ? '#1C1E22' : '#FFFFFF', 'widget')]}>
      {box}
      {props.saveAt > 0 ? note(`${things(props.ready)} saved`, () => ({ saveAt: 0 }), 'undo-save') : props.total > 0 ? caught : quick}
    </VStack>
  );
};

export default createWidget<AddProps>('AddAnything', AddAnything, { items: [], ready: 0, total: 0, saveAt: 0, usuals: [], taps: [] });
