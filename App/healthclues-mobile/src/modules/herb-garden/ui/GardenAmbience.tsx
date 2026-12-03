import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useEffect, useRef } from 'react';

type Percent = `${number}%`;
type ButterflyProps = { left: Percent; top: Percent; tint: string; delay: number; scale?: number };

function Butterfly({ left, top, tint, delay, scale = 1 }: ButterflyProps) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(progress, { toValue: 1, duration: 4400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(progress, { toValue: 0, duration: 4400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [delay, progress]);

  const motion = {
    opacity: progress.interpolate({ inputRange: [0, 0.18, 0.82, 1], outputRange: [0.55, 0.9, 0.9, 0.55] }),
    transform: [
      { translateX: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 12, -5] }) },
      { translateY: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -8, 3] }) },
      { rotate: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-8deg', '8deg', '-4deg'] }) },
      { scale },
    ],
  } as const;

  return (
    <Animated.View pointerEvents="none" style={[styles.butterfly, { left, top }, motion]}>
      <View style={[styles.wing, styles.leftWing, { backgroundColor: tint }]} />
      <View style={[styles.wing, styles.rightWing, { backgroundColor: tint }]} />
      <View style={styles.body} />
    </Animated.View>
  );
}

function DistantBird({ left, top, delay }: { left: Percent; top: Percent; delay: number }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(progress, { toValue: 1, duration: 6500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(progress, { toValue: 0, duration: 6500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [delay, progress]);

  return (
    <Animated.View pointerEvents="none" style={[styles.bird, { left, top }, {
      opacity: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.25, 0.72, 0.25] }),
      transform: [
        { translateX: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 9, -2] }) },
        { translateY: progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -3, 1] }) },
      ],
    }]}>
      <Text style={styles.birdMark}>⌁</Text>
    </Animated.View>
  );
}

export function GardenAmbience() {
  return (
    <View testID="garden-ambience" pointerEvents="none" style={styles.layer}>
      <Butterfly left="16%" top="45%" tint="#E8A5D8" delay={0} scale={0.75} />
      <Butterfly left="78%" top="47%" tint="#FFD37C" delay={900} scale={0.62} />
      <Butterfly left="42%" top="67%" tint="#9DD8C7" delay={1700} scale={0.58} />
      <Butterfly left="86%" top="72%" tint="#F1B1CF" delay={2400} scale={0.5} />
      <Butterfly left="28%" top="53%" tint="#F6D98A" delay={500} scale={0.48} />
      <Butterfly left="58%" top="58%" tint="#B8D9FF" delay={2100} scale={0.54} />
      <Butterfly left="72%" top="78%" tint="#DFA8F2" delay={3100} scale={0.46} />
      <DistantBird left="52%" top="22%" delay={300} />
      <DistantBird left="68%" top="27%" delay={1900} />
      <DistantBird left="77%" top="21%" delay={3300} />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, zIndex: 1 },
  butterfly: { position: 'absolute', width: 18, height: 14, alignItems: 'center', justifyContent: 'center' },
  wing: { position: 'absolute', width: 7, height: 10, borderRadius: 8, opacity: 0.82 },
  leftWing: { left: 1, transform: [{ rotate: '-28deg' }] },
  rightWing: { right: 1, transform: [{ rotate: '28deg' }] },
  body: { width: 2, height: 9, borderRadius: 2, backgroundColor: '#453044' },
  bird: { position: 'absolute', width: 18, height: 12 },
  birdMark: { color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '700', lineHeight: 12 },
});
