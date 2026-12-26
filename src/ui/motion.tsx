// Small movements that run on the phone's own animation thread, so they stay smooth while the app is busy.
import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, type PressableProps, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

/** A button that gives a little under the finger and springs back. */
export function PressScale({
  children,
  style,
  containerStyle,
  to = 0.97,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & { children: ReactNode; style?: StyleProp<ViewStyle>; containerStyle?: StyleProp<ViewStyle>; to?: number }) {
  const scale = useMemo(() => new Animated.Value(1), []);
  const move = (toValue: number) => Animated.spring(scale, { toValue, useNativeDriver: true, speed: 40, bounciness: toValue === 1 ? 6 : 0 }).start();
  return (
    <Animated.View style={[containerStyle, { transform: [{ scale }] }]}>
      <Pressable {...rest} onPressIn={() => move(to)} onPressOut={() => move(1)} style={style}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

/** Fades and lifts its content in when it appears. */
export function FadeIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const shown = useRef(false);
  const progress = useMemo(() => new Animated.Value(0), []);
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    Animated.timing(progress, { toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [progress]);
  return (
    <Animated.View style={[styles.fill, style, { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
