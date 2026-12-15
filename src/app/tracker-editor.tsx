import React, { useMemo, useState } from 'react';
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
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolIcon } from '@/components/SymbolIcon';
import { useBoreal } from '@/state/BorealProvider';
import {
  COLORS,
  RADII,
  SPACING,
  TRACKER_COLOR_PRESETS,
  TRACKER_SYMBOL_PRESETS,
} from '@/theme/tokens';

function parseOptionalPositiveInt(raw: string): number | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.floor(num);
}

export default function TrackerEditorSheet() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { allTrackers, saveTracker, removeTracker } = useBoreal();

  const existing = useMemo(
    () => (params.id ? allTrackers.find((t) => t.id === params.id) : undefined),
    [allTrackers, params.id]
  );

  const [name, setName] = useState(existing?.name ?? '');
  const [unit, setUnit] = useState(existing?.unit ?? 'unit');
  const [symbol, setSymbol] = useState<string>(existing?.symbol ?? 'sparkles');
  const [color, setColor] = useState(existing?.color ?? TRACKER_COLOR_PRESETS[0]);
  const [pinned, setPinned] = useState(existing?.pinnedToWidget ?? false);
  const [dailyCap, setDailyCap] = useState(
    existing?.softDailyCap ? String(existing.softDailyCap) : ''
  );
  const [weeklyCap, setWeeklyCap] = useState(
    existing?.softWeeklyCap ? String(existing.softWeeklyCap) : ''
  );

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Give your tracker a short name.');
      return;
    }
    await saveTracker(
      {
        name,
        unit,
        symbol,
        color,
        softDailyCap: parseOptionalPositiveInt(dailyCap),
        softWeeklyCap: parseOptionalPositiveInt(weeklyCap),
        pinnedToWidget: pinned,
      },
      existing?.id
    );
    router.back();
  };

  const handleDelete = () => {
    if (!existing) return;
    Alert.alert(
      `Delete ${existing.name}?`,
      'This removes the tracker and its log history.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await removeTracker(existing.id);
            router.back();
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBtn}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
        <Text style={styles.title}>{existing ? 'Edit Tracker' : 'New Tracker'}</Text>
        <Pressable onPress={() => void handleSave()} style={styles.headerBtn}>
          <Text style={[styles.saveHeaderText, { color }]}>Save</Text>
        </Pressable>
      </View>

      {/* Live Preview */}
      <View style={styles.previewWrap}>
        <View style={[styles.previewBadge, { backgroundColor: `${color}24` }]}>
          <SymbolIcon name={symbol} size={28} color={color} />
        </View>
        <Text style={styles.previewName}>{name.trim() || 'Preview'}</Text>
      </View>

      {/* Name & Unit */}
      <View style={styles.card}>
        <Text style={styles.fieldLabel}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="e.g. Beer, Snus, Coffee"
          placeholderTextColor={COLORS.labelTertiary}
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>Unit label</Text>
        <TextInput
          value={unit}
          onChangeText={setUnit}
          placeholder="e.g. pint, pouch, session, cup"
          placeholderTextColor={COLORS.labelTertiary}
          style={styles.input}
        />
      </View>

      {/* Icon Picker */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Icon</Text>
        <View style={styles.symbolGrid}>
          {TRACKER_SYMBOL_PRESETS.map((item) => {
            const active = symbol === item.name;
            return (
              <Pressable
                key={item.name}
                onPress={() => setSymbol(item.name)}
                style={[
                  styles.symbolCell,
                  active && {
                    borderColor: color,
                    backgroundColor: `${color}22`,
                  },
                ]}
                accessibilityLabel={item.label}
              >
                <SymbolIcon
                  name={item.name}
                  size={20}
                  color={active ? color : COLORS.labelSecondary}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Color Picker */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Accent Color</Text>
        <View style={styles.colorRow}>
          {TRACKER_COLOR_PRESETS.map((hex) => {
            const active = color === hex;
            return (
              <Pressable
                key={hex}
                onPress={() => setColor(hex)}
                style={[
                  styles.colorDotWrap,
                  active && { borderColor: COLORS.label },
                ]}
              >
                <View style={[styles.colorDot, { backgroundColor: hex }]} />
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Optional Soft Pace Caps */}
      <View style={styles.card}>
        <Text style={styles.fieldLabel}>Optional Soft Pace (Zero Guilt)</Text>
        <Text style={styles.helperText}>
          Leave blank to just log freely. Set a soft number to get a chill buddy
          reminder when you pass it.
        </Text>
        <View style={styles.capRow}>
          <View style={styles.capField}>
            <Text style={styles.capLabel}>Daily</Text>
            <TextInput
              value={dailyCap}
              onChangeText={setDailyCap}
              placeholder="Off"
              placeholderTextColor={COLORS.labelTertiary}
              keyboardType="number-pad"
              style={styles.input}
            />
          </View>
          <View style={styles.capField}>
            <Text style={styles.capLabel}>Weekly</Text>
            <TextInput
              value={weeklyCap}
              onChangeText={setWeeklyCap}
              placeholder="Off"
              placeholderTextColor={COLORS.labelTertiary}
              keyboardType="number-pad"
              style={styles.input}
            />
          </View>
        </View>
      </View>

      {/* Widget Pin */}
      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Pin to Home Screen Widget</Text>
            <Text style={styles.helperText}>Up to 4 trackers shown at once</Text>
          </View>
          <Switch
            value={pinned}
            onValueChange={setPinned}
            trackColor={{ true: color, false: COLORS.fillStrong }}
          />
        </View>
      </View>

      {existing && (
        <Pressable style={styles.deleteBtn} onPress={handleDelete}>
          <Text style={styles.deleteBtnText}>Delete Tracker</Text>
        </Pressable>
      )}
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
    gap: SPACING.lg,
    paddingBottom: 48,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBtn: {
    minHeight: 44,
    minWidth: 60,
    justifyContent: 'center',
  },
  cancelText: {
    color: COLORS.labelSecondary,
    fontSize: 16,
  },
  title: {
    color: COLORS.label,
    fontSize: 18,
    fontWeight: '700',
  },
  saveHeaderText: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'right',
  },
  previewWrap: {
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
  },
  previewBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewName: {
    color: COLORS.label,
    fontSize: 20,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.cardFillOpaque,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
    gap: SPACING.sm,
  },
  fieldLabel: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  helperText: {
    color: COLORS.labelTertiary,
    fontSize: 12,
    lineHeight: 17,
  },
  input: {
    minHeight: 44,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.fillSoft,
    color: COLORS.label,
    fontSize: 16,
  },
  section: {
    gap: SPACING.sm,
  },
  sectionTitle: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  symbolGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  symbolCell: {
    width: 48,
    height: 48,
    borderRadius: RADII.md,
    backgroundColor: COLORS.cardFillOpaque,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  colorDotWrap: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    padding: 3,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorDot: {
    flex: 1,
    borderRadius: RADII.pill,
  },
  capRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.xs,
  },
  capField: {
    flex: 1,
    gap: 4,
  },
  capLabel: {
    color: COLORS.labelSecondary,
    fontSize: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  switchTitle: {
    color: COLORS.label,
    fontSize: 15,
    fontWeight: '600',
  },
  deleteBtn: {
    minHeight: 48,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255, 107, 129, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    color: COLORS.destructive,
    fontSize: 16,
    fontWeight: '600',
  },
});
