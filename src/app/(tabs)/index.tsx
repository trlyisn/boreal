import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GlassContainer } from 'expo-glass-effect';
import { router } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BuddyPill } from '@/components/BuddyPill';
import { GlassSurface } from '@/components/GlassSurface';
import { SymbolIcon } from '@/components/SymbolIcon';
import { UndoToast } from '@/components/UndoToast';
import { formatFriendlyDayLabel, parseDayKey } from '@/domain/rollover';
import type { Tracker } from '@/domain/types';
import { useBoreal } from '@/state/BorealProvider';
import { AURORA_THEMES } from '@/theme/auroras';
import { COLORS, RADII, SPACING } from '@/theme/tokens';

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const {
    trackers,
    todayDayKey,
    todayCounts,
    activeNudge,
    undoBanner,
    settings,
    reduceTransparency,
    logTracker,
    decrementTrackerToday,
    undoLastAction,
  } = useBoreal();

  const theme = AURORA_THEMES[settings.auroraTheme] ?? AURORA_THEMES.northern;
  const [dismissedNudgeKey, setDismissedNudgeKey] = useState<string | null>(null);
  const [actionTracker, setActionTracker] = useState<Tracker | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [noteText, setNoteText] = useState('');

  const nudgeKey = activeNudge
    ? `${activeNudge.trackerId}-${activeNudge.reason}-${activeNudge.current}`
    : null;
  const showNudge = activeNudge && nudgeKey !== dismissedNudgeKey;

  const totalToday = useMemo(
    () => trackers.reduce((sum, t) => sum + (todayCounts[t.id] ?? 0), 0),
    [todayCounts, trackers]
  );

  const dateSubtitle = useMemo(() => {
    const { year, monthIndex0, day } = parseDayKey(todayDayKey);
    const d = new Date(year, monthIndex0, day, 12, 0, 0, 0);
    const formatted = d.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
    return `${formatted} · ${totalToday} logged`;
  }, [todayDayKey, totalToday]);

  const cardBg = reduceTransparency ? COLORS.cardFillOpaque : COLORS.cardFill;

  const closeActionModal = () => {
    setActionTracker(null);
    setNoteMode(false);
    setNoteText('');
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + SPACING.lg,
            paddingBottom: insets.bottom + 128,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header with floating native Liquid Glass controls */}
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.title}>
              {formatFriendlyDayLabel(todayDayKey, todayDayKey)}
            </Text>
            <Text style={styles.subtitle}>{dateSubtitle}</Text>
          </View>

          <GlassContainer spacing={8} style={styles.toolbarGroup}>
            <Pressable
              onPress={() => router.push('/tracker-editor')}
              accessibilityRole="button"
              accessibilityLabel="Add tracker"
            >
              <GlassSurface glassStyle="regular" interactive style={styles.iconBtn}>
                <SymbolIcon name="plus" size={20} color={COLORS.label} />
              </GlassSurface>
            </Pressable>

            <Pressable
              onPress={() => router.push('/settings')}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <GlassSurface glassStyle="regular" interactive style={styles.iconBtn}>
                <SymbolIcon name="gearshape.fill" size={19} color={COLORS.label} />
              </GlassSurface>
            </Pressable>
          </GlassContainer>
        </View>

        {showNudge && activeNudge && (
          <BuddyPill
            nudge={activeNudge}
            onDismiss={() => setDismissedNudgeKey(nudgeKey)}
          />
        )}

        {/* 2-Column 1-Tap Tracker Grid (dark material cards — no glass on content) */}
        {trackers.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: cardBg }]}>
            <SymbolIcon name="sparkles" size={28} color={theme.accentHex} />
            <Text style={styles.emptyTitle}>Clean slate</Text>
            <Text style={styles.emptySubtitle}>
              Tap + to add whatever you feel like tracking.
            </Text>
            <Pressable
              style={[styles.emptyBtn, { backgroundColor: theme.accentHex }]}
              onPress={() => router.push('/tracker-editor')}
            >
              <Text style={styles.emptyBtnText}>Add Tracker</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.grid}>
            {trackers.map((tracker) => {
              const count = todayCounts[tracker.id] ?? 0;
              const cap = tracker.softDailyCap;
              const progress = cap && cap > 0 ? Math.min(1, count / cap) : null;

              return (
                <Pressable
                  key={tracker.id}
                  onPress={() => void logTracker(tracker.id)}
                  onLongPress={() => setActionTracker(tracker)}
                  delayLongPress={260}
                  style={({ pressed }) => [
                    styles.card,
                    {
                      backgroundColor: cardBg,
                      borderColor: progress !== null ? theme.borderTint : COLORS.cardBorder,
                      transform: [{ scale: pressed ? 0.96 : 1 }],
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${tracker.name}, ${count} today. Tap to add 1, hold for options.`}
                >
                  <View style={styles.cardTop}>
                    <View
                      style={[
                        styles.symbolBadge,
                        { backgroundColor: `${tracker.color}24` },
                      ]}
                    >
                      <SymbolIcon
                        name={tracker.symbol}
                        size={19}
                        color={tracker.color}
                      />
                    </View>
                    <Pressable
                      onPress={() => setActionTracker(tracker)}
                      hitSlop={12}
                      style={styles.moreBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`${tracker.name} options`}
                    >
                      <SymbolIcon
                        name="ellipsis"
                        size={15}
                        color={COLORS.labelTertiary}
                      />
                    </Pressable>
                  </View>

                  <Text style={styles.cardCount}>{count}</Text>

                  <View style={styles.cardBottom}>
                    <Text style={styles.cardName} numberOfLines={1}>
                      {tracker.name}
                    </Text>
                    <Text style={styles.cardUnit} numberOfLines={1}>
                      {tracker.unit}
                      {cap ? ` · soft ${cap}` : ''}
                    </Text>
                  </View>

                  {progress !== null && (
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${Math.max(4, Math.round(progress * 100))}%`,
                            backgroundColor: tracker.color,
                          },
                        ]}
                      />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}

        <Text style={styles.hintText}>
          Tap a card for +1 · Hold for notes, undo, or edits
        </Text>
      </ScrollView>

      <UndoToast
        banner={undoBanner}
        bottomOffset={insets.bottom + 76}
        onUndo={() => void undoLastAction()}
      />

      {/* Quick Action Sheet */}
      <Modal
        visible={actionTracker !== null}
        transparent
        animationType="fade"
        onRequestClose={closeActionModal}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Pressable style={styles.modalBackdrop} onPress={closeActionModal}>
          <Pressable style={styles.actionSheet} onPress={() => {}}>
            {actionTracker && (
              <>
                <View style={styles.actionHeader}>
                  <View
                    style={[
                      styles.symbolBadge,
                      { backgroundColor: `${actionTracker.color}24` },
                    ]}
                  >
                    <SymbolIcon
                      name={actionTracker.symbol}
                      size={18}
                      color={actionTracker.color}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.actionTitle}>{actionTracker.name}</Text>
                    <Text style={styles.actionMeta}>
                      {todayCounts[actionTracker.id] ?? 0} today · {actionTracker.unit}
                    </Text>
                  </View>
                </View>

                {noteMode ? (
                  <View style={styles.noteBox}>
                    <TextInput
                      value={noteText}
                      onChangeText={setNoteText}
                      placeholder="Optional note (e.g. rooftop, IPA)"
                      placeholderTextColor={COLORS.labelTertiary}
                      style={styles.noteInput}
                      autoFocus
                    />
                    <Pressable
                      style={[
                        styles.noteSaveBtn,
                        { backgroundColor: actionTracker.color },
                      ]}
                      onPress={async () => {
                        await logTracker(actionTracker.id, {
                          amount: 1,
                          note: noteText,
                        });
                        closeActionModal();
                      }}
                    >
                      <Text style={styles.noteSaveText}>Log +1 with Note</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.actionList}>
                    <Pressable
                      style={styles.actionRow}
                      onPress={async () => {
                        await logTracker(actionTracker.id, { amount: 2 });
                        closeActionModal();
                      }}
                    >
                      <SymbolIcon name="plus.circle.fill" size={18} color={COLORS.label} />
                      <Text style={styles.actionRowText}>Add +2</Text>
                    </Pressable>

                    <Pressable
                      style={styles.actionRow}
                      onPress={() => setNoteMode(true)}
                    >
                      <SymbolIcon name="note.text" size={18} color={COLORS.label} />
                      <Text style={styles.actionRowText}>Log +1 with Note</Text>
                    </Pressable>

                    <Pressable
                      style={styles.actionRow}
                      onPress={async () => {
                        await decrementTrackerToday(actionTracker.id);
                        closeActionModal();
                      }}
                    >
                      <SymbolIcon name="minus.circle" size={18} color={COLORS.labelSecondary} />
                      <Text style={styles.actionRowText}>Remove Last Today (-1)</Text>
                    </Pressable>

                    <Pressable
                      style={styles.actionRow}
                      onPress={() => {
                        const id = actionTracker.id;
                        closeActionModal();
                        router.push({ pathname: '/tracker-editor', params: { id } });
                      }}
                    >
                      <SymbolIcon name="slider.horizontal.3" size={18} color={COLORS.label} />
                      <Text style={styles.actionRowText}>Edit Tracker</Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}
          </Pressable>
        </Pressable>
        </GestureHandlerRootView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    paddingHorizontal: SPACING.xl,
    gap: SPACING.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: COLORS.label,
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  subtitle: {
    color: COLORS.labelSecondary,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  toolbarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  card: {
    width: '48%',
    flexGrow: 1,
    minHeight: 154,
    borderRadius: RADII.xl,
    padding: SPACING.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  symbolBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardCount: {
    color: COLORS.label,
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
  },
  cardBottom: {
    gap: 2,
  },
  cardName: {
    color: COLORS.label,
    fontSize: 16,
    fontWeight: '600',
  },
  cardUnit: {
    color: COLORS.labelSecondary,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 3,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    height: '100%',
    borderRadius: RADII.pill,
  },
  emptyCard: {
    borderRadius: RADII.xl,
    padding: SPACING.xxl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
    alignItems: 'center',
    gap: SPACING.md,
  },
  emptyTitle: {
    color: COLORS.label,
    fontSize: 20,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: COLORS.labelSecondary,
    fontSize: 15,
    textAlign: 'center',
  },
  emptyBtn: {
    marginTop: SPACING.xs,
    minHeight: 44,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: {
    color: '#050914',
    fontSize: 15,
    fontWeight: '700',
  },
  hintText: {
    color: COLORS.labelTertiary,
    fontSize: 12,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 6, 14, 0.62)',
    justifyContent: 'flex-end',
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
  },
  actionSheet: {
    backgroundColor: '#131B2E',
    borderRadius: RADII.xl,
    padding: SPACING.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorderStrong,
    gap: SPACING.md,
  },
  actionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.separator,
  },
  actionTitle: {
    color: COLORS.label,
    fontSize: 18,
    fontWeight: '700',
  },
  actionMeta: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  actionList: {
    gap: SPACING.xs,
  },
  actionRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fillSoft,
  },
  actionRowText: {
    color: COLORS.label,
    fontSize: 16,
    fontWeight: '500',
  },
  noteBox: {
    gap: SPACING.md,
  },
  noteInput: {
    minHeight: 46,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.fillSoft,
    color: COLORS.label,
    fontSize: 16,
  },
  noteSaveBtn: {
    minHeight: 46,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteSaveText: {
    color: '#050914',
    fontSize: 15,
    fontWeight: '700',
  },
});
