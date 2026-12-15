import React, { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useBoreal } from '@/state/BorealProvider';
import { AURORA_THEMES } from '@/theme/auroras';

function AuroraOrb({
  color,
  opacity,
  size,
  gradientId,
}: {
  color: string;
  opacity: number;
  size: number;
  gradientId: string;
}) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor={color} stopOpacity={opacity} />
          <Stop offset="45%" stopColor={color} stopOpacity={opacity * 0.42} />
          <Stop offset="100%" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width={size} height={size} fill={`url(#${gradientId})`} />
    </Svg>
  );
}

/**
 * Lightweight 60fps OLED Aurora background using oversized react-native-svg
 * RadialGradient orbs driven by staggered Reanimated 4 drift/breathe loops.
 * Respects Reduce Motion and pulses softly whenever +1 is logged.
 */
export function AuroraBackground() {
  const { settings, bloomEvent, reduceMotion } = useBoreal();
  const { width, height } = useWindowDimensions();
  const theme = AURORA_THEMES[settings.auroraTheme] ?? AURORA_THEMES.northern;

  const orbSize = Math.max(width, height) * 0.92;

  const drift1X = useSharedValue(0);
  const drift1Y = useSharedValue(0);
  const drift2X = useSharedValue(0);
  const drift2Y = useSharedValue(0);
  const drift3Scale = useSharedValue(1);
  const bloomScale = useSharedValue(0.6);
  const bloomOpacity = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(drift1X);
      cancelAnimation(drift1Y);
      cancelAnimation(drift2X);
      cancelAnimation(drift2Y);
      cancelAnimation(drift3Scale);
      drift1X.set(0);
      drift1Y.set(0);
      drift2X.set(0);
      drift2Y.set(0);
      drift3Scale.set(1);
      return;
    }

    drift1X.set(
      withRepeat(
        withSequence(
          withTiming(36, { duration: 14000, easing: Easing.inOut(Easing.sin) }),
          withTiming(-28, { duration: 14000, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
    drift1Y.set(
      withRepeat(
        withSequence(
          withTiming(28, { duration: 16000, easing: Easing.inOut(Easing.sin) }),
          withTiming(-18, { duration: 16000, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
    drift2X.set(
      withDelay(
        1800,
        withRepeat(
          withSequence(
            withTiming(-40, { duration: 18000, easing: Easing.inOut(Easing.sin) }),
            withTiming(30, { duration: 18000, easing: Easing.inOut(Easing.sin) })
          ),
          -1,
          true
        )
      )
    );
    drift2Y.set(
      withRepeat(
        withSequence(
          withTiming(-32, { duration: 15000, easing: Easing.inOut(Easing.sin) }),
          withTiming(24, { duration: 15000, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
    drift3Scale.set(
      withRepeat(
        withSequence(
          withTiming(1.14, { duration: 19000, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.92, { duration: 19000, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        true
      )
    );
  }, [drift1X, drift1Y, drift2X, drift2Y, drift3Scale, reduceMotion]);

  useEffect(() => {
    if (bloomEvent.seq === 0 || reduceMotion) return;
    bloomScale.set(0.55);
    bloomOpacity.set(0.45);
    bloomScale.set(withTiming(1.38, { duration: 820, easing: Easing.out(Easing.cubic) }));
    bloomOpacity.set(withTiming(0, { duration: 820, easing: Easing.out(Easing.quad) }));
  }, [bloomEvent.seq, bloomOpacity, bloomScale, reduceMotion]);

  const orb1Style = useAnimatedStyle(() => ({
    transform: [{ translateX: drift1X.get() }, { translateY: drift1Y.get() }],
  }));

  const orb2Style = useAnimatedStyle(() => ({
    transform: [{ translateX: drift2X.get() }, { translateY: drift2Y.get() }],
  }));

  const orb3Style = useAnimatedStyle(() => ({
    transform: [{ scale: drift3Scale.get() }],
  }));

  const bloomStyle = useAnimatedStyle(() => ({
    opacity: bloomOpacity.get(),
    transform: [{ scale: bloomScale.get() }],
  }));

  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.baseHex }]}
      pointerEvents="none"
    >
      <Animated.View
        style={[
          styles.orbWrap,
          { top: -orbSize * 0.34, left: -orbSize * 0.28 },
          orb1Style,
        ]}
      >
        <AuroraOrb
          color={theme.ribbon1Hex}
          opacity={0.44}
          size={orbSize}
          gradientId={`orb1-${theme.id}`}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.orbWrap,
          { top: height * 0.08, right: -orbSize * 0.38 },
          orb2Style,
        ]}
      >
        <AuroraOrb
          color={theme.ribbon2Hex}
          opacity={0.36}
          size={orbSize}
          gradientId={`orb2-${theme.id}`}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.orbWrap,
          { bottom: -orbSize * 0.36, left: width * 0.5 - orbSize * 0.5 },
          orb3Style,
        ]}
      >
        <AuroraOrb
          color={theme.ribbon3Hex}
          opacity={0.40}
          size={orbSize}
          gradientId={`orb3-${theme.id}`}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.orbWrap,
          { top: height * 0.38 - orbSize * 0.42, left: width * 0.5 - orbSize * 0.42 },
          bloomStyle,
        ]}
      >
        <AuroraOrb
          color={bloomEvent.color}
          opacity={0.62}
          size={orbSize * 0.84}
          gradientId={`bloom-${bloomEvent.seq}`}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  orbWrap: {
    position: 'absolute',
  },
});
