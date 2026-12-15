import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BuddyNudge } from '@/domain/types';
import { COLORS, RADII, SPACING } from '@/theme/tokens';
import { SymbolIcon } from './SymbolIcon';

interface BuddyPillProps {
  nudge: BuddyNudge;
  onDismiss: () => void;
}

/**
 * Chill friend-style reminder when an optional soft pace cap is reached.
 * Never red, never blocks logging, easily dismissed.
 */
export function BuddyPill({ nudge, onDismiss }: BuddyPillProps) {
  const scopeLabel = nudge.reason === 'daily' ? 'today' : 'this week';

  return (
    <View
      style={styles.container}
      accessibilityRole="text"
      accessibilityLabel={`${nudge.phrase}. ${nudge.trackerName}: ${nudge.current} of soft pace ${nudge.cap} ${scopeLabel}.`}
    >
      <View style={styles.iconWrap}>
        <SymbolIcon name="sparkles" size={14} color={COLORS.nudgeAccent} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.phrase}>{nudge.phrase}</Text>
        <Text style={styles.meta}>
          {nudge.trackerName} · {nudge.current} / {nudge.cap} {scopeLabel}
        </Text>
      </View>
      <Pressable
        onPress={onDismiss}
        hitSlop={10}
        style={styles.dismissBtn}
        accessibilityRole="button"
        accessibilityLabel="Dismiss note"
      >
        <SymbolIcon name="xmark" size={13} color={COLORS.labelSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADII.lg,
    backgroundColor: 'rgba(28, 36, 66, 0.78)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(167, 184, 255, 0.32)',
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(167, 184, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  phrase: {
    color: COLORS.label,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  meta: {
    color: COLORS.labelSecondary,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  dismissBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
