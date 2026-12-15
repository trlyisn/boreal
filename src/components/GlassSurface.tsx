import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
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
 * Strictly for toolbars, floating pills, and controls (never content cards).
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
  const canUseGlass = !reduceTransparency && isLiquidGlassAvailable();

  if (!canUseGlass) {
    return (
      <View
        style={[
          styles.fallback,
          { backgroundColor: tintColor ? tintColor : COLORS.cardFillOpaque },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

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

const styles = StyleSheet.create({
  fallback: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorderStrong,
  },
});
