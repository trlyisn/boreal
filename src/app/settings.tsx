import React, { useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import {
  SettingsModalSheets,
  type ActiveSettingsSheet,
  type SettingsSheetKind,
} from '@/components/SettingsModalSheets';
import { SymbolIcon } from '@/components/SymbolIcon';
import { parseAndValidateBackup, serializeBackup } from '@/domain/backup';
import { MAX_WIDGET_TRACKERS } from '@/domain/widgetSync';
import { useBoreal } from '@/state/BorealProvider';
import { AURORA_THEMES } from '@/theme/auroras';
import { COLORS, RADII, SPACING } from '@/theme/tokens';
import { formatAppVersionDisplay } from '@/utils/version';

function SummaryRow({
  icon,
  iconColor,
  label,
  value,
  statusDotColor,
  onPress,
  isFirst = false,
}: {
  icon: string;
  iconColor: string;
  label: string;
  value: string;
  statusDotColor?: string;
  onPress?: () => void;
  isFirst?: boolean;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !isFirst && styles.rowBorder,
        pressed && onPress && styles.rowPressed,
      ]}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${label}, ${value}`}
    >
      <View style={[styles.rowIcon, { backgroundColor: `${iconColor}20` }]}>
        <SymbolIcon name={icon} size={16} color={iconColor} />
      </View>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowRight}>
        {statusDotColor && (
          <View style={[styles.statusDot, { backgroundColor: statusDotColor }]} />
        )}
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
        {onPress && (
          <SymbolIcon name="chevron.right" size={13} color={COLORS.labelTertiary} />
        )}
      </View>
    </Pressable>
  );
}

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
  const [activeSheet, setActiveSheet] = useState<ActiveSettingsSheet | null>(null);
  const [busyBackup, setBusyBackup] = useState(false);
  const sheetSessionRef = useRef(0);
  const versionTapRef = useRef<{ count: number; lastMs: number }>({ count: 0, lastMs: 0 });

  const pinnedCount = trackers.filter((t) => t.pinnedToWidget).length;
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const buildNumber = String(Constants.expoConfig?.extra?.buildNumber ?? '1');
  const versionLabel = formatAppVersionDisplay(appVersion, buildNumber);

  const openSheet = (kind: SettingsSheetKind) => {
    sheetSessionRef.current += 1;
    setActiveSheet({ kind, session: sheetSessionRef.current });
    Haptics.selectionAsync().catch(() => {});
  };

  const handleTogglePin = async (trackerId: string, nextValue: boolean) => {
    const target = trackers.find((t) => t.id === trackerId);
    if (!target) return;
    if (nextValue && pinnedCount >= MAX_WIDGET_TRACKERS) return;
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

  const handleVersionTap = async () => {
    const now = Date.now();
    const prev = versionTapRef.current;
    const count = now - prev.lastMs < 1500 ? prev.count + 1 : 1;
    versionTapRef.current = { count, lastMs: now };

    if (count >= 7 && !settings.secretThemeUnlocked) {
      versionTapRef.current = { count: 0, lastMs: 0 };
      await saveSettings({ secretThemeUnlocked: true, auroraTheme: 'phosphor' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert('Phosphor Unlocked', 'Secret CRT emerald Aurora theme is now active.');
    }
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

      setActiveSheet(null);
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
    <View style={styles.screen}>
      <ScrollView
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
            <Text style={[styles.doneText, { color: theme.accentTextHex }]}>Done</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <View style={styles.group}>
            <SummaryRow
              isFirst
              icon="sparkles"
              iconColor={theme.accentHex}
              label="Aurora Theme"
              value={theme.name}
              onPress={() => openSheet('theme')}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tracking & Pace</Text>
          <View style={styles.group}>
            <SummaryRow
              isFirst
              icon="moon.stars.fill"
              iconColor="#9D7BFF"
              label="Day Rollover"
              value={`${String(settings.rolloverHour).padStart(2, '0')}:00`}
              onPress={() => openSheet('rollover')}
            />
            <SummaryRow
              icon="banknote.fill"
              iconColor="#FF9E44"
              label="Default Currency"
              value={settings.defaultCurrency}
              onPress={() => openSheet('currency')}
            />
            <SummaryRow
              icon="text.bubble.fill"
              iconColor="#29C7E8"
              label="Buddy Nudges"
              value={`${settings.buddyNudges.length} lines`}
              onPress={() => openSheet('nudges')}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Widget & Data</Text>
          <View style={styles.group}>
            <SummaryRow
              isFirst
              icon="square.grid.2x2.fill"
              iconColor="#2DE2A6"
              label="Home Screen Widget"
              value={`${pinnedCount} pinned`}
              statusDotColor={activeAppGroup ? '#2DE2A6' : '#FF9E44'}
              onPress={() => openSheet('widget')}
            />
            <SummaryRow
              icon="externaldrive.fill"
              iconColor="#72EFDD"
              label="Backup & Restore"
              value="Offline JSON"
              onPress={() => openSheet('backup')}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <View style={styles.group}>
            <SummaryRow
              isFirst
              icon="info.circle.fill"
              iconColor={theme.accentHex}
              label="Version"
              value={versionLabel}
              onPress={() => void handleVersionTap()}
            />
            <SummaryRow
              icon="lock.shield.fill"
              iconColor="#2DE2A6"
              label="Privacy"
              value="100% On-Device"
            />
          </View>
        </View>
      </ScrollView>

      <SettingsModalSheets
        activeSheet={activeSheet}
        onClose={() => setActiveSheet(null)}
        settings={settings}
        trackers={trackers}
        activeAppGroup={activeAppGroup}
        busyBackup={busyBackup}
        onSelectTheme={async (id) => {
          await saveSettings({ auroraTheme: id });
          Haptics.selectionAsync().catch(() => {});
        }}
        onSelectRollover={async (hour) => {
          await saveSettings({ rolloverHour: hour });
          Haptics.selectionAsync().catch(() => {});
        }}
        onSelectCurrency={async (currencyCode) => {
          await saveSettings({ defaultCurrency: currencyCode });
          Haptics.selectionAsync().catch(() => {});
        }}
        onTogglePin={handleTogglePin}
        onUpdateNudges={async (lines) => {
          await saveSettings({ buddyNudges: lines });
        }}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />
    </View>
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
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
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
  sectionTitle: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 4,
  },
  group: {
    backgroundColor: COLORS.cardFillOpaque,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
    paddingHorizontal: SPACING.lg,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.separator,
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    color: COLORS.label,
    fontSize: 16,
    fontWeight: '500',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    maxWidth: '48%',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: RADII.pill,
  },
  rowValue: {
    color: COLORS.labelSecondary,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
});
