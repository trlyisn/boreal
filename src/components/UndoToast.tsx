import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { UndoBanner } from '@/state/BorealProvider';
import { COLORS, RADII, SPACING } from '@/theme/tokens';
import { GlassSurface } from './GlassSurface';

interface UndoToastProps {
  banner: UndoBanner | null;
  bottomOffset: number;
  onUndo: () => void;
}

/**
 * Floating Liquid Glass undo pill mounted only while active
 * (never hidden with opacity: 0 so native Liquid Glass renders properly).
 */
export function UndoToast({ banner, bottomOffset, onUndo }: UndoToastProps) {
  if (!banner) return null;

  return (
    <View style={[styles.anchor, { bottom: bottomOffset }]} pointerEvents="box-none">
      <GlassSurface glassStyle="regular" interactive style={styles.pill}>
        <View style={[styles.dot, { backgroundColor: banner.color }]} />
        <Text style={styles.label}>{banner.label}</Text>
        <Pressable
          onPress={onUndo}
          style={styles.undoButton}
          accessibilityRole="button"
          accessibilityLabel={`Undo ${banner.label}`}
        >
          <Text style={styles.undoText}>Undo</Text>
        </Pressable>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    left: SPACING.xl,
    right: SPACING.xl,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingLeft: SPACING.lg,
    paddingRight: SPACING.sm,
    paddingVertical: SPACING.sm,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: RADII.pill,
  },
  label: {
    color: COLORS.label,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  undoButton: {
    minHeight: 34,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.fillStrong,
    justifyContent: 'center',
  },
  undoText: {
    color: COLORS.label,
    fontSize: 14,
    fontWeight: '700',
  },
});
