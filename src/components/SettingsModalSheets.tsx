import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SymbolIcon } from '@/components/SymbolIcon';
import { SUPPORTED_CURRENCIES } from '@/domain/matesBill';
import { DEFAULT_BUDDY_NUDGES } from '@/domain/nudges';
import { MAX_WIDGET_TRACKERS } from '@/domain/widgetSync';
import type { AppSettings, AuroraThemeId, Tracker } from '@/domain/types';
import { ALL_AURORA_THEMES, AURORA_THEMES, PUBLIC_AURORA_THEMES } from '@/theme/auroras';
import { COLORS, RADII, SPACING } from '@/theme/tokens';

export type SettingsSheetKind =
  | 'theme'
  | 'rollover'
  | 'currency'
  | 'widget'
  | 'nudges'
  | 'backup';

export interface ActiveSettingsSheet {
  kind: SettingsSheetKind;
  session: number;
}

interface SettingsModalSheetsProps {
  activeSheet: ActiveSettingsSheet | null;
  onClose: () => void;
  settings: AppSettings;
  trackers: Tracker[];
  activeAppGroup: string | null;
  busyBackup: boolean;
  onSelectTheme: (themeId: AuroraThemeId) => Promise<void>;
  onSelectRollover: (hour: number) => Promise<void>;
  onSelectCurrency: (currencyCode: string) => Promise<void>;
  onTogglePin: (trackerId: string, nextValue: boolean) => Promise<void>;
  onUpdateNudges: (lines: string[]) => Promise<void>;
  onExportBackup: () => Promise<void>;
  onImportBackup: () => Promise<void>;
}

const SHEET_TITLES: Record<SettingsSheetKind, string> = {
  theme: 'Aurora Theme',
  rollover: 'Day Rollover',
  currency: 'Default Currency',
  widget: 'Home Screen Widget',
  nudges: 'Buddy Nudge Lines',
  backup: 'Backup & Restore',
};

const ROLLOVER_HOURS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

function NudgesEditorBody({
  phrases,
  accentHex,
  onUpdateNudges,
}: {
  phrases: string[];
  accentHex: string;
  onUpdateNudges: (lines: string[]) => Promise<void>;
}) {
  const [newPhrase, setNewPhrase] = useState('');

  const handleAdd = async () => {
    const cleaned = newPhrase.trim();
    if (!cleaned) return;
    await onUpdateNudges([...phrases, cleaned]);
    setNewPhrase('');
  };

  const handleRemove = async (idx: number) => {
    const remaining = phrases.filter((_, i) => i !== idx);
    await onUpdateNudges(remaining.length > 0 ? remaining : [...DEFAULT_BUDDY_NUDGES]);
  };

  return (
    <View style={styles.bodyStack}>
      <Text style={styles.helperText}>
        Shown casually on Today and the Home Screen widget if you pass an optional soft pace.
      </Text>

      <View style={styles.listGroup}>
        {phrases.map((line, idx) => (
          <View
            key={`${line}-${idx}`}
            style={[styles.rowBetween, idx > 0 && styles.rowBorder, { minHeight: 46 }]}
          >
            <Text style={[styles.rowTitle, { flex: 1, fontSize: 14 }]}>{line}</Text>
            <Pressable
              onPress={() => void handleRemove(idx)}
              hitSlop={10}
              accessibilityLabel="Remove line"
            >
              <SymbolIcon name="trash" size={15} color={COLORS.labelTertiary} />
            </Pressable>
          </View>
        ))}
      </View>

      <View style={styles.addRow}>
        <TextInput
          value={newPhrase}
          onChangeText={setNewPhrase}
          placeholder="Add your own chill line..."
          placeholderTextColor={COLORS.labelTertiary}
          style={styles.input}
          returnKeyType="done"
          onSubmitEditing={() => void handleAdd()}
        />
        <Pressable style={styles.addBtn} onPress={() => void handleAdd()}>
          <Text style={styles.addBtnText}>Add</Text>
        </Pressable>
      </View>

      <Pressable
        style={styles.secondaryBtn}
        onPress={() => void onUpdateNudges([...DEFAULT_BUDDY_NUDGES])}
      >
        <Text style={[styles.secondaryBtnText, { color: accentHex }]}>Reset to Defaults</Text>
      </Pressable>
    </View>
  );
}

export function SettingsModalSheets({
  activeSheet,
  onClose,
  settings,
  trackers,
  activeAppGroup,
  busyBackup,
  onSelectTheme,
  onSelectRollover,
  onSelectCurrency,
  onTogglePin,
  onUpdateNudges,
  onExportBackup,
  onImportBackup,
}: SettingsModalSheetsProps) {
  const theme = AURORA_THEMES[settings.auroraTheme] ?? AURORA_THEMES.northern;
  const visibleThemes = settings.secretThemeUnlocked ? ALL_AURORA_THEMES : PUBLIC_AURORA_THEMES;
  const pinnedCount = trackers.filter((t) => t.pinnedToWidget).length;

  return (
    <Modal
      visible={activeSheet !== null}
      transparent
      animationType="fade"
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.gestureRoot}>
        <Pressable style={styles.backdrop} onPress={onClose}>
          {activeSheet && (
            <Pressable
              key={`${activeSheet.kind}_${activeSheet.session}`}
              style={[styles.sheetCard, { borderColor: theme.borderTint }]}
              onPress={() => {}}
            >
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>{SHEET_TITLES[activeSheet.kind]}</Text>
                <Pressable
                  onPress={onClose}
                  style={styles.closeBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Close sheet"
                >
                  <SymbolIcon name="xmark" size={16} color={COLORS.labelSecondary} />
                </Pressable>
              </View>

              <ScrollView
                style={styles.sheetScroll}
                contentContainerStyle={styles.sheetScrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {activeSheet.kind === 'theme' && (
                  <View style={styles.bodyStack}>
                    {visibleThemes.map((t) => {
                      const selected = settings.auroraTheme === t.id;
                      return (
                        <Pressable
                          key={t.id}
                          onPress={() => void onSelectTheme(t.id)}
                          style={[
                            styles.optionCard,
                            selected && {
                              borderColor: t.accentHex,
                              backgroundColor: t.surfaceTint,
                            },
                          ]}
                        >
                          <View style={styles.swatchRow}>
                            <View style={[styles.swatchDot, { backgroundColor: t.ribbon1Hex }]} />
                            <View style={[styles.swatchDot, { backgroundColor: t.ribbon2Hex }]} />
                            <View style={[styles.swatchDot, { backgroundColor: t.ribbon3Hex }]} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rowTitle}>
                              {t.name}
                              {t.secret ? ' · Secret' : ''}
                            </Text>
                            <Text style={styles.rowSub}>{t.subtitle}</Text>
                          </View>
                          {selected && (
                            <SymbolIcon
                              name="checkmark.circle.fill"
                              size={20}
                              color={t.accentHex}
                            />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                {activeSheet.kind === 'rollover' && (
                  <View style={styles.bodyStack}>
                    <Text style={styles.helperText}>
                      Logs before this hour stay on tonight’s tally in both the app and widget.
                    </Text>
                    <View style={styles.hourGrid}>
                      {ROLLOVER_HOURS.map((hour) => {
                        const active = settings.rolloverHour === hour;
                        return (
                          <Pressable
                            key={hour}
                            onPress={() => void onSelectRollover(hour)}
                            style={[
                              styles.hourChip,
                              active && {
                                borderColor: theme.accentHex,
                                backgroundColor: theme.surfaceTint,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.hourText,
                                active && { color: theme.accentTextHex, fontWeight: '700' },
                              ]}
                            >
                              {String(hour).padStart(2, '0')}:00
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}

                {activeSheet.kind === 'currency' && (
                  <View style={styles.listGroup}>
                    {SUPPORTED_CURRENCIES.map((c, idx) => {
                      const active = settings.defaultCurrency === c.code;
                      return (
                        <Pressable
                          key={c.code}
                          onPress={() => void onSelectCurrency(c.code)}
                          style={[
                            styles.rowBetween,
                            idx > 0 && styles.rowBorder,
                            { minHeight: 48 },
                          ]}
                        >
                          <Text style={styles.rowTitle}>
                            {c.code} · {c.label}
                          </Text>
                          <View style={styles.currencyRight}>
                            <Text style={styles.rowSub}>{c.symbol}</Text>
                            {active && (
                              <SymbolIcon
                                name="checkmark"
                                size={16}
                                color={theme.accentHex}
                              />
                            )}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                {activeSheet.kind === 'widget' && (
                  <View style={styles.bodyStack}>
                    <View style={styles.statusBanner}>
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: activeAppGroup ? '#2DE2A6' : '#FF9E44' },
                        ]}
                      />
                      <Text style={styles.statusText}>
                        {activeAppGroup
                          ? `Live App Group active: ${activeAppGroup}`
                          : 'Deep-link fallback mode (App Group unavailable)'}
                      </Text>
                    </View>

                    <Text style={styles.helperText}>
                      Pin up to {MAX_WIDGET_TRACKERS} trackers ({pinnedCount}/{MAX_WIDGET_TRACKERS}{' '}
                      pinned).
                    </Text>

                    <View style={styles.listGroup}>
                      {trackers.map((t, idx) => (
                        <View
                          key={t.id}
                          style={[
                            styles.rowBetween,
                            idx > 0 && styles.rowBorder,
                            { minHeight: 50 },
                          ]}
                        >
                          <View style={styles.pinLeft}>
                            <SymbolIcon name={t.symbol} size={17} color={t.color} />
                            <Text style={styles.rowTitle}>{t.name}</Text>
                          </View>
                          <Switch
                            value={t.pinnedToWidget}
                            onValueChange={(val) => {
                              if (val && pinnedCount >= MAX_WIDGET_TRACKERS) {
                                Alert.alert(
                                  'Widget is full',
                                  `You can pin up to ${MAX_WIDGET_TRACKERS} trackers on the Home Screen widget.`
                                );
                                return;
                              }
                              void onTogglePin(t.id, val);
                            }}
                            trackColor={{ true: theme.accentHex, false: COLORS.fillStrong }}
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {activeSheet.kind === 'nudges' && (
                  <NudgesEditorBody
                    phrases={settings.buddyNudges}
                    accentHex={theme.accentTextHex}
                    onUpdateNudges={onUpdateNudges}
                  />
                )}

                {activeSheet.kind === 'backup' && (
                  <View style={styles.bodyStack}>
                    <Text style={styles.helperText}>
                      Everything stays offline on your phone with zero accounts or telemetry. Export
                      a JSON snapshot anytime so a certificate revoke never wipes your history.
                    </Text>
                    <Pressable
                      disabled={busyBackup}
                      style={[styles.primaryBtn, { backgroundColor: theme.accentHex }]}
                      onPress={() => void onExportBackup()}
                    >
                      <Text style={styles.primaryBtnText}>
                        {busyBackup ? 'Working...' : 'Export JSON Backup'}
                      </Text>
                    </Pressable>
                    <Pressable
                      disabled={busyBackup}
                      style={styles.secondaryBtn}
                      onPress={() => void onImportBackup()}
                    >
                      <Text style={styles.secondaryBtnText}>Import JSON Backup</Text>
                    </Pressable>
                  </View>
                )}
              </ScrollView>
            </Pressable>
          )}
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  sheetCard: {
    maxHeight: '82%',
    backgroundColor: '#0D1220',
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: SPACING.xl,
    gap: SPACING.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    color: COLORS.label,
    fontSize: 20,
    fontWeight: '700',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.fillSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetScroll: {
    flexGrow: 0,
  },
  sheetScrollContent: {
    paddingBottom: SPACING.xs,
  },
  bodyStack: {
    gap: SPACING.md,
  },
  helperText: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  listGroup: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: RADII.lg,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 4,
  },
  swatchDot: {
    width: 12,
    height: 12,
    borderRadius: RADII.pill,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.separator,
  },
  rowTitle: {
    color: COLORS.label,
    fontSize: 15,
    fontWeight: '600',
  },
  rowSub: {
    color: COLORS.labelSecondary,
    fontSize: 13,
  },
  hourGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  hourChip: {
    minWidth: 74,
    minHeight: 42,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hourText: {
    color: COLORS.labelSecondary,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  currencyRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADII.md,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: RADII.pill,
  },
  statusText: {
    flex: 1,
    color: COLORS.labelSecondary,
    fontSize: 12,
  },
  pinLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  addRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.fillSoft,
    color: COLORS.label,
    fontSize: 14,
  },
  addBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fillStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    color: COLORS.label,
    fontSize: 14,
    fontWeight: '600',
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#050914',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.fillStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: COLORS.label,
    fontSize: 15,
    fontWeight: '600',
  },
});
