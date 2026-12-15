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
import { router } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuroraBarChart } from '@/components/AuroraBarChart';
import { GlassSurface } from '@/components/GlassSurface';
import { SymbolIcon } from '@/components/SymbolIcon';
import {
  formatPeriodLabel,
  getMonthRange,
  getWeekRange,
  parseDayKey,
  shiftDayKey,
} from '@/domain/rollover';
import { computePeriodSummary } from '@/domain/stats';
import type { LogEntry } from '@/domain/types';
import { useBoreal } from '@/state/BorealProvider';
import { AURORA_THEMES } from '@/theme/auroras';
import { COLORS, RADII, SPACING } from '@/theme/tokens';

type StatsMode = 'day' | 'week' | 'month';

export default function StatsScreen() {
  const insets = useSafeAreaInsets();
  const {
    allTrackers,
    entries,
    todayDayKey,
    settings,
    reduceTransparency,
    updateEntryNote,
    removeEntry,
  } = useBoreal();

  const theme = AURORA_THEMES[settings.auroraTheme] ?? AURORA_THEMES.northern;
  const cardBg = reduceTransparency ? COLORS.cardFillOpaque : COLORS.cardFill;

  const [mode, setMode] = useState<StatsMode>('week');
  const [anchorDayKey, setAnchorDayKey] = useState(todayDayKey);
  const [editingEntry, setEditingEntry] = useState<LogEntry | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const dayKeys = useMemo(() => {
    if (mode === 'day') return [anchorDayKey];
    if (mode === 'week') return getWeekRange(anchorDayKey, settings.rolloverHour).dayKeys;
    const { year, monthIndex0 } = parseDayKey(anchorDayKey);
    return getMonthRange(year, monthIndex0, settings.rolloverHour).dayKeys;
  }, [anchorDayKey, mode, settings.rolloverHour]);

  const summary = useMemo(
    () =>
      computePeriodSummary(
        entries,
        allTrackers,
        mode,
        dayKeys,
        settings.rolloverHour
      ),
    [allTrackers, dayKeys, entries, mode, settings.rolloverHour]
  );

  const trackerMap = useMemo(
    () => new Map(allTrackers.map((t) => [t.id, t])),
    [allTrackers]
  );

  const stepPeriod = (dir: -1 | 1) => {
    if (mode === 'day') {
      setAnchorDayKey(shiftDayKey(anchorDayKey, dir));
    } else if (mode === 'week') {
      setAnchorDayKey(shiftDayKey(anchorDayKey, dir * 7));
    } else {
      const { year, monthIndex0 } = parseDayKey(anchorDayKey);
      const moved = new Date(year, monthIndex0 + dir, 1, 12, 0, 0, 0);
      const mStr = String(moved.getMonth() + 1).padStart(2, '0');
      setAnchorDayKey(`${moved.getFullYear()}-${mStr}-01`);
    }
  };

  const periodLabel = formatPeriodLabel(
    mode,
    anchorDayKey,
    todayDayKey,
    settings.rolloverHour
  );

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
        {/* Header */}
        <View style={styles.headerRow}>
          <Text style={styles.title}>Stats</Text>
          <Pressable
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel="Settings"
          >
            <GlassSurface glassStyle="regular" interactive style={styles.iconBtn}>
              <SymbolIcon name="gearshape.fill" size={19} color={COLORS.label} />
            </GlassSurface>
          </Pressable>
        </View>

        {/* Floating Glass Segmented Switcher */}
        <GlassSurface glassStyle="regular" style={styles.segmentWrap}>
          {(['day', 'week', 'month'] as const).map((m) => {
            const active = mode === m;
            return (
              <Pressable
                key={m}
                onPress={() => {
                  setMode(m);
                  setAnchorDayKey(todayDayKey);
                }}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: COLORS.fillStrong },
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    active && { color: COLORS.label, fontWeight: '700' },
                  ]}
                >
                  {m === 'day' ? 'Day' : m === 'week' ? 'Week' : 'Month'}
                </Text>
              </Pressable>
            );
          })}
        </GlassSurface>

        {/* Date Stepper */}
        <View style={styles.stepperRow}>
          <Pressable
            onPress={() => stepPeriod(-1)}
            style={styles.stepBtn}
            accessibilityLabel="Previous period"
          >
            <SymbolIcon name="chevron.left" size={17} color={COLORS.label} />
          </Pressable>
          <Text style={styles.periodLabel}>{periodLabel}</Text>
          <Pressable
            onPress={() => stepPeriod(1)}
            style={styles.stepBtn}
            accessibilityLabel="Next period"
          >
            <SymbolIcon name="chevron.right" size={17} color={COLORS.label} />
          </Pressable>
        </View>

        {/* Chart Card */}
        <View
          style={[
            styles.chartCard,
            { backgroundColor: cardBg, borderColor: theme.borderTint },
          ]}
        >
          <View style={styles.chartHeader}>
            <Text style={styles.chartTotal}>{summary.totalCount}</Text>
            <Text style={styles.chartSub}>total logged</Text>
          </View>
          <AuroraBarChart
            buckets={summary.buckets}
            accent1={theme.ribbon1Hex}
            accent2={theme.ribbon3Hex}
          />
        </View>

        {/* Per-Tracker Breakdown */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Breakdown</Text>
          <View style={[styles.listCard, { backgroundColor: cardBg }]}>
            {summary.trackerSummaries.length === 0 ? (
              <Text style={styles.emptyInline}>Nothing logged in this period.</Text>
            ) : (
              summary.trackerSummaries.map((item, idx) => (
                <View
                  key={item.tracker.id}
                  style={[
                    styles.breakdownRow,
                    idx > 0 && styles.rowBorder,
                  ]}
                >
                  <View
                    style={[
                      styles.symbolDot,
                      { backgroundColor: `${item.tracker.color}24` },
                    ]}
                  >
                    <SymbolIcon
                      name={item.tracker.symbol}
                      size={16}
                      color={item.tracker.color}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowName}>{item.tracker.name}</Text>
                    <Text style={styles.rowMeta}>
                      {mode === 'day'
                        ? item.tracker.unit
                        : `avg ${item.dailyAvg} / day`}
                    </Text>
                  </View>
                  <Text style={styles.rowCount}>{item.total}</Text>
                </View>
              ))
            )}
          </View>
        </View>

        {/* Recent Entries Timeline */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Entries</Text>
          <View style={[styles.listCard, { backgroundColor: cardBg }]}>
            {summary.filteredEntries.length === 0 ? (
              <Text style={styles.emptyInline}>No entries yet.</Text>
            ) : (
              summary.filteredEntries.slice(0, 40).map((entry, idx) => {
                const t = trackerMap.get(entry.trackerId);
                const d = new Date(entry.timestamp);
                const timeStr = d.toLocaleTimeString(undefined, {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                const dayStr = d.toLocaleDateString(undefined, {
                  weekday: 'short',
                });

                return (
                  <Pressable
                    key={entry.id}
                    onPress={() => {
                      setEditingEntry(entry);
                      setNoteInput(entry.note ?? '');
                    }}
                    style={[styles.entryRow, idx > 0 && styles.rowBorder]}
                  >
                    <View
                      style={[
                        styles.entryColorBar,
                        { backgroundColor: t?.color ?? COLORS.labelTertiary },
                      ]}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.entryTitle}>
                        +{entry.amount} {t?.name ?? 'Removed'}
                      </Text>
                      <Text style={styles.entryMeta}>
                        {dayStr} {timeStr}
                        {entry.source !== 'app' ? ` · ${entry.source}` : ''}
                        {entry.note ? ` · "${entry.note}"` : ''}
                      </Text>
                    </View>
                    <SymbolIcon
                      name="pencil"
                      size={13}
                      color={COLORS.labelTertiary}
                    />
                  </Pressable>
                );
              })
            )}
          </View>
        </View>
      </ScrollView>

      {/* Edit Note / Delete Entry Modal */}
      <Modal
        visible={editingEntry !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingEntry(null)}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setEditingEntry(null)}
          >
          <Pressable style={styles.sheetCard} onPress={() => {}}>
            <Text style={styles.sheetTitle}>Edit Entry</Text>
            <TextInput
              value={noteInput}
              onChangeText={setNoteInput}
              placeholder="Add a note (optional)"
              placeholderTextColor={COLORS.labelTertiary}
              style={styles.sheetInput}
              autoFocus
            />
            <View style={styles.sheetActions}>
              <Pressable
                style={[styles.saveBtn, { backgroundColor: theme.accentHex }]}
                onPress={async () => {
                  if (!editingEntry) return;
                  await updateEntryNote(editingEntry.id, noteInput);
                  setEditingEntry(null);
                }}
              >
                <Text style={styles.saveBtnText}>Save Note</Text>
              </Pressable>
              <Pressable
                style={styles.deleteBtn}
                onPress={async () => {
                  if (!editingEntry) return;
                  await removeEntry(editingEntry.id);
                  setEditingEntry(null);
                }}
              >
                <Text style={styles.deleteBtnText}>Delete Entry</Text>
              </Pressable>
            </View>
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
  },
  title: {
    color: COLORS.label,
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  segmentWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  segmentBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    color: COLORS.labelSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodLabel: {
    color: COLORS.label,
    fontSize: 17,
    fontWeight: '600',
  },
  chartCard: {
    borderRadius: RADII.xl,
    padding: SPACING.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
    gap: SPACING.md,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACING.sm,
  },
  chartTotal: {
    color: COLORS.label,
    fontSize: 32,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  chartSub: {
    color: COLORS.labelSecondary,
    fontSize: 14,
  },
  sectionBlock: {
    gap: SPACING.sm,
  },
  sectionTitle: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  listCard: {
    borderRadius: RADII.xl,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
  },
  emptyInline: {
    color: COLORS.labelTertiary,
    fontSize: 14,
    paddingVertical: SPACING.lg,
    textAlign: 'center',
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.separator,
  },
  symbolDot: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowName: {
    color: COLORS.label,
    fontSize: 16,
    fontWeight: '600',
  },
  rowMeta: {
    color: COLORS.labelSecondary,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  rowCount: {
    color: COLORS.label,
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 52,
    paddingVertical: SPACING.xs,
  },
  entryColorBar: {
    width: 4,
    height: 28,
    borderRadius: RADII.pill,
  },
  entryTitle: {
    color: COLORS.label,
    fontSize: 15,
    fontWeight: '600',
  },
  entryMeta: {
    color: COLORS.labelSecondary,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 6, 14, 0.65)',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  sheetCard: {
    backgroundColor: '#131B2E',
    borderRadius: RADII.xl,
    padding: SPACING.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorderStrong,
    gap: SPACING.md,
  },
  sheetTitle: {
    color: COLORS.label,
    fontSize: 20,
    fontWeight: '700',
  },
  sheetInput: {
    minHeight: 46,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.fillSoft,
    color: COLORS.label,
    fontSize: 16,
  },
  sheetActions: {
    gap: SPACING.sm,
  },
  saveBtn: {
    minHeight: 46,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#050914',
    fontSize: 15,
    fontWeight: '700',
  },
  deleteBtn: {
    minHeight: 44,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255, 107, 129, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    color: COLORS.destructive,
    fontSize: 15,
    fontWeight: '600',
  },
});
