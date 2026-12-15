import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { SymbolIcon } from '@/components/SymbolIcon';
import { parseAndValidateBackup, serializeBackup } from '@/domain/backup';
import { SUPPORTED_CURRENCIES } from '@/domain/matesBill';
import { DEFAULT_BUDDY_NUDGES } from '@/domain/nudges';
import { MAX_WIDGET_TRACKERS } from '@/domain/widgetSync';
import { useBoreal } from '@/state/BorealProvider';
import { AURORA_THEME_LIST, AURORA_THEMES } from '@/theme/auroras';
import { COLORS, RADII, SPACING } from '@/theme/tokens';

export default function SettingsSheet() {
  const {
    trackers,
    settings,
    activeAppGroup,
    saveSettings,
    saveTracker,
    getExportDump,
    restoreBackupDump,
  } = useBoreal();

  const theme = AURORA_THEMES[settings.auroraTheme] ?? AURORA_THEMES.northern;
  const [newPhrase, setNewPhrase] = useState('');
  const [busyBackup, setBusyBackup] = useState(false);

  const pinnedCount = trackers.filter((t) => t.pinnedToWidget).length;
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const buildNumber = String(Constants.expoConfig?.extra?.buildNumber ?? '1');

  const handleTogglePin = async (trackerId: string, nextValue: boolean) => {
    const target = trackers.find((t) => t.id === trackerId);
    if (!target) return;
    if (nextValue && pinnedCount >= MAX_WIDGET_TRACKERS) {
      Alert.alert(
        'Widget is full',
        `You can pin up to ${MAX_WIDGET_TRACKERS} trackers on the Home Screen widget.`
      );
      return;
    }
    await saveTracker(
      {
        name: target.name,
        unit: target.unit,
        symbol: target.symbol,
        color: target.color,
        softDailyCap: target.softDailyCap,
        softWeeklyCap: target.softWeeklyCap,
        pinnedToWidget: nextValue,
      },
      target.id
    );
  };

  const handleAddPhrase = async () => {
    const cleaned = newPhrase.trim();
    if (!cleaned) return;
    await saveSettings({ buddyNudges: [...settings.buddyNudges, cleaned] });
    setNewPhrase('');
  };

  const handleRemovePhrase = async (idx: number) => {
    const remaining = settings.buddyNudges.filter((_, i) => i !== idx);
    await saveSettings({
      buddyNudges: remaining.length > 0 ? remaining : [...DEFAULT_BUDDY_NUDGES],
    });
  };

  const handleExportBackup = async () => {
    if (busyBackup) return;
    setBusyBackup(true);
    try {
      const dump = await getExportDump();
      const json = serializeBackup(dump, appVersion, Date.now());
      const stamp = new Date().toISOString().slice(0, 10);
      const file = new File(Paths.cache, `boreal-backup-${stamp}.json`);
      await file.write(json);

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert('Saved', `Backup written to ${file.uri}`);
        return;
      }
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        UTI: 'public.json',
        dialogTitle: 'Export Boreal Backup',
      });
    } catch (err) {
      Alert.alert('Export failed', String(err instanceof Error ? err.message : err));
    } finally {
      setBusyBackup(false);
    }
  };

  const handleImportBackup = async () => {
    if (busyBackup) return;
    setBusyBackup(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'public.json', '*/*'],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]?.uri) {
        return;
      }
      const raw = await new File(result.assets[0].uri).text();
      const parsed = parseAndValidateBackup(raw);
      if (!parsed.ok) {
        Alert.alert('Invalid backup', parsed.error);
        return;
      }

      Alert.alert(
        'Restore backup?',
        `Replace all local data with ${parsed.envelope.data.logEntries.length} logs and ${parsed.envelope.data.trackers.length} trackers from v${parsed.envelope.appVersion}?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            style: 'destructive',
            onPress: async () => {
              await restoreBackupDump(parsed.envelope.data);
              Alert.alert('Restored', 'Your Boreal logbook has been restored.');
            },
          },
        ]
      );
    } catch (err) {
      Alert.alert('Import failed', String(err instanceof Error ? err.message : err));
    } finally {
      setBusyBackup(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
        <Pressable
          onPress={() => router.back()}
          style={styles.doneBtn}
          accessibilityRole="button"
          accessibilityLabel="Close settings"
        >
          <Text style={[styles.doneText, { color: theme.accentHex }]}>Done</Text>
        </Pressable>
      </View>

      {/* Aurora Themes */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Aurora Theme</Text>
        <View style={styles.themeGrid}>
          {AURORA_THEME_LIST.map((t) => {
            const active = settings.auroraTheme === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => void saveSettings({ auroraTheme: t.id })}
                style={[
                  styles.themeCard,
                  active && { borderColor: t.accentHex, backgroundColor: `${t.accentHex}1A` },
                ]}
              >
                <View style={styles.swatchRow}>
                  <View style={[styles.swatchDot, { backgroundColor: t.ribbon1Hex }]} />
                  <View style={[styles.swatchDot, { backgroundColor: t.ribbon2Hex }]} />
                  <View style={[styles.swatchDot, { backgroundColor: t.ribbon3Hex }]} />
                </View>
                <Text style={styles.themeName}>{t.name}</Text>
                <Text style={styles.themeSub}>{t.subtitle}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Rollover Hour */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Night-Owl Day Rollover</Text>
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                New day starts at {String(settings.rolloverHour).padStart(2, '0')}:00
              </Text>
              <Text style={styles.rowSub}>
                Logs before this hour stay on tonight’s tally.
              </Text>
            </View>
            <View style={styles.stepper}>
              <Pressable
                style={styles.stepBtn}
                onPress={() =>
                  void saveSettings({
                    rolloverHour: Math.max(0, settings.rolloverHour - 1),
                  })
                }
              >
                <SymbolIcon name="minus" size={16} color={COLORS.label} />
              </Pressable>
              <Pressable
                style={styles.stepBtn}
                onPress={() =>
                  void saveSettings({
                    rolloverHour: Math.min(11, settings.rolloverHour + 1),
                  })
                }
              >
                <SymbolIcon name="plus" size={16} color={COLORS.label} />
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      {/* Default Currency */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Default Table Currency</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {SUPPORTED_CURRENCIES.map((c) => {
            const active = settings.defaultCurrency === c.code;
            return (
              <Pressable
                key={c.code}
                onPress={() => void saveSettings({ defaultCurrency: c.code })}
                style={[
                  styles.currencyChip,
                  active && {
                    borderColor: theme.accentHex,
                    backgroundColor: `${theme.accentHex}22`,
                  },
                ]}
              >
                <Text style={styles.currencyCode}>{c.code}</Text>
                <Text style={styles.currencySym}>{c.symbol}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Widget Pinning + FlareStore App Group Diagnostics */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Home Screen Widget</Text>
        <View style={styles.card}>
          <View style={styles.statusRow}>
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

          {trackers.map((t, idx) => (
            <View
              key={t.id}
              style={[styles.rowBetween, styles.pinRow, idx >= 0 && styles.rowBorder]}
            >
              <View style={styles.pinLeft}>
                <SymbolIcon name={t.symbol} size={16} color={t.color} />
                <Text style={styles.rowTitle}>{t.name}</Text>
              </View>
              <Switch
                value={t.pinnedToWidget}
                onValueChange={(val) => void handleTogglePin(t.id, val)}
                trackColor={{ true: theme.accentHex, false: COLORS.fillStrong }}
              />
            </View>
          ))}
        </View>
      </View>

      {/* Editable Buddy Nudges */}
      <View style={styles.section}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Buddy Nudge Lines</Text>
          <Pressable
            onPress={() =>
              void saveSettings({ buddyNudges: [...DEFAULT_BUDDY_NUDGES] })
            }
          >
            <Text style={[styles.resetText, { color: theme.accentHex }]}>Reset</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          {settings.buddyNudges.map((line, idx) => (
            <View
              key={`${line}-${idx}`}
              style={[styles.rowBetween, idx > 0 && styles.rowBorder, { minHeight: 44 }]}
            >
              <Text style={[styles.rowTitle, { flex: 1, fontSize: 14 }]}>{line}</Text>
              <Pressable
                onPress={() => void handleRemovePhrase(idx)}
                hitSlop={10}
                accessibilityLabel="Remove line"
              >
                <SymbolIcon name="trash" size={14} color={COLORS.labelTertiary} />
              </Pressable>
            </View>
          ))}

          <View style={[styles.addPhraseRow, styles.rowBorder]}>
            <TextInput
              value={newPhrase}
              onChangeText={setNewPhrase}
              placeholder="Add your own chill line..."
              placeholderTextColor={COLORS.labelTertiary}
              style={styles.phraseInput}
              returnKeyType="done"
              onSubmitEditing={() => void handleAddPhrase()}
            />
            <Pressable style={styles.addPhraseBtn} onPress={() => void handleAddPhrase()}>
              <Text style={styles.addPhraseText}>Add</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Backup & Restore */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Backup & Restore</Text>
        <View style={styles.card}>
          <Text style={styles.rowSub}>
            Everything stays offline on your phone. Export a JSON copy anytime so a
            cert revoke never wipes your history.
          </Text>
          <View style={styles.backupBtns}>
            <Pressable
              style={[styles.backupPrimary, { backgroundColor: theme.accentHex }]}
              onPress={() => void handleExportBackup()}
            >
              <Text style={styles.backupPrimaryText}>Export JSON</Text>
            </Pressable>
            <Pressable
              style={styles.backupSecondary}
              onPress={() => void handleImportBackup()}
            >
              <Text style={styles.backupSecondaryText}>Import JSON</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <Text style={styles.versionFooter}>
        Boreal v{appVersion} (build {buildNumber}) · Zero telemetry
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.sheetBg,
  },
  content: {
    padding: SPACING.xl,
    gap: SPACING.xl,
    paddingBottom: 48,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: COLORS.label,
    fontSize: 26,
    fontWeight: '700',
  },
  doneBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.sm,
    justifyContent: 'center',
  },
  doneText: {
    fontSize: 17,
    fontWeight: '600',
  },
  section: {
    gap: SPACING.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  resetText: {
    fontSize: 13,
    fontWeight: '600',
  },
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  themeCard: {
    width: '48%',
    flexGrow: 1,
    padding: SPACING.md,
    borderRadius: RADII.lg,
    backgroundColor: COLORS.cardFillOpaque,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    gap: 5,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  swatchDot: {
    width: 14,
    height: 14,
    borderRadius: RADII.pill,
  },
  themeName: {
    color: COLORS.label,
    fontSize: 15,
    fontWeight: '600',
  },
  themeSub: {
    color: COLORS.labelTertiary,
    fontSize: 12,
  },
  card: {
    backgroundColor: COLORS.cardFillOpaque,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
    gap: SPACING.sm,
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
    paddingTop: SPACING.sm,
  },
  rowTitle: {
    color: COLORS.label,
    fontSize: 15,
    fontWeight: '600',
  },
  rowSub: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  stepper: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fillSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  currencyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.cardFillOpaque,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  currencyCode: {
    color: COLORS.label,
    fontSize: 14,
    fontWeight: '600',
  },
  currencySym: {
    color: COLORS.labelSecondary,
    fontSize: 13,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingBottom: SPACING.xs,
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
  pinRow: {
    minHeight: 46,
  },
  pinLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  addPhraseRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'center',
  },
  phraseInput: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.fillSoft,
    color: COLORS.label,
    fontSize: 14,
  },
  addPhraseBtn: {
    minHeight: 42,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fillStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhraseText: {
    color: COLORS.label,
    fontSize: 14,
    fontWeight: '600',
  },
  backupBtns: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  backupPrimary: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backupPrimaryText: {
    color: '#050914',
    fontSize: 15,
    fontWeight: '700',
  },
  backupSecondary: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.fillStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backupSecondaryText: {
    color: COLORS.label,
    fontSize: 15,
    fontWeight: '600',
  },
  versionFooter: {
    color: COLORS.labelTertiary,
    fontSize: 12,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
