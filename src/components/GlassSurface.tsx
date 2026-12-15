import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable, type GlassStyle } from 'expo-glass-effect';
import { useBoreal } from '@/state/BorealProvider';
import { COLORS } from '@/theme/tokens';

interface GlassSurfaceProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  glassStyle?: GlassStyle;
  tintColor?: string;
  interactive?: boolean;
}

/**
 * Floating functional-layer Liquid Glass wrapper.
 * - iOS 26/27: native `GlassView` (`expo-glass-effect`)
 * - Older iOS / non-glass: frosted `BlurView` (`systemUltraThinMaterialDark`) + 1px specular border
 * - Reduce Transparency: crisp opaque dark surface
 * Never animate opacity to 0 on GlassSurface or its ancestors.
 */
export function GlassSurface({
  children,
  style,
  glassStyle = 'regular',
  tintColor,
  interactive = false,
}: GlassSurfaceProps) {
  const { reduceTransparency } = useBoreal();

  if (reduceTransparency) {
    return (
      <View
        style={[
          styles.specularBorder,
          { backgroundColor: tintColor ?? COLORS.cardFillOpaque },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  if (isLiquidGlassAvailable()) {
    return (
      <GlassView
        glassEffectStyle={glassStyle}
        tintColor={tintColor}
        isInteractive={interactive}
        colorScheme="dark"
        style={style}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <BlurView
      tint="systemUltraThinMaterialDark"
      intensity={glassStyle === 'clear' ? 28 : 48}
      style={[styles.specularBorder, styles.blurFallback, style]}
    >
      {children}
    </BlurView>
  );
}

export const LiquidGlassSurface = GlassSurface;

const styles = StyleSheet.create({
  specularBorder: {
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  blurFallback: {
    backgroundColor: 'rgba(13, 19, 34, 0.42)',
  },
});
