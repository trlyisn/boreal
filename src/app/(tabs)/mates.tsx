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
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassSurface } from '@/components/GlassSurface';
import { SymbolIcon } from '@/components/SymbolIcon';
import {
  calculateTableSummary,
  formatMinorForInput,
  formatMoney,
  parsePriceInputToMinor,
} from '@/domain/matesBill';
import type { TableMenuItem } from '@/domain/types';
import { useBoreal } from '@/state/BorealProvider';
import { AURORA_THEMES } from '@/theme/auroras';
import { COLORS, RADII, SPACING } from '@/theme/tokens';

const TIP_OPTIONS = [0, 10, 15];

export default function MatesScreen() {
  const insets = useSafeAreaInsets();
  const {
    activeTable,
    sessions,
    mates,
    trackers,
    settings,
    reduceTransparency,
    startNewTable,
    selectTableSession,
    addMate,
    saveMenuItem,
    logMateDrink,
    undoMateDrink,
    setMatePaid,
    setTableTip,
    settleActiveTable,
    reopenTable,
  } = useBoreal();

  const theme = AURORA_THEMES[settings.auroraTheme] ?? AURORA_THEMES.northern;
  const cardBg = reduceTransparency ? COLORS.cardFillOpaque : COLORS.cardFill;

  const [newTableOpen, setNewTableOpen] = useState(false);
  const [tableTitleInput, setTableTitleInput] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mateNameInput, setMateNameInput] = useState('');

  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [editingMenuItem, setEditingMenuItem] = useState<TableMenuItem | null>(null);
  const [menuNameInput, setMenuNameInput] = useState('');
  const [menuPriceInput, setMenuPriceInput] = useState('');
  const [menuTrackerId, setMenuTrackerId] = useState<string | null>(null);

  const bill = useMemo(() => {
    if (!activeTable) return null;
    return calculateTableSummary(
      activeTable.participants,
      activeTable.menuItems,
      activeTable.entries,
      activeTable.session.tipPercent
    );
  }, [activeTable]);

  const regularSuggestions = useMemo(() => {
    if (!activeTable) return [];
    const presentIds = new Set(activeTable.participants.map((p) => p.mateId));
    return mates.filter((m) => !m.isSelf && m.isRegular && !presentIds.has(m.id));
  }, [activeTable, mates]);

  const openMenuEditor = (item: TableMenuItem | null) => {
    setEditingMenuItem(item);
    setMenuNameInput(item?.name ?? '');
    setMenuPriceInput(
      item && activeTable
        ? formatMinorForInput(item.priceMinor, activeTable.session.currencyCode)
        : ''
    );
    setMenuTrackerId(item?.linkedTrackerId ?? null);
    setMenuModalOpen(true);
  };

  const handleSaveMenuItem = async () => {
    if (!activeTable) return;
    const priceMinor = parsePriceInputToMinor(
      menuPriceInput,
      activeTable.session.currencyCode
    );
    if (!menuNameInput.trim() || priceMinor === null) return;
    await saveMenuItem({
      id: editingMenuItem?.id,
      name: menuNameInput,
      priceMinor,
      linkedTrackerId: menuTrackerId,
    });
    setMenuModalOpen(false);
  };

  const handleCreateTable = async () => {
    const fallbackTitle = new Date().toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    await startNewTable({
      title: tableTitleInput.trim() || `${fallbackTitle} · Night Out`,
      currencyCode: settings.defaultCurrency,
    });
    setTableTitleInput('');
    setNewTableOpen(false);
  };

  const handleAddMate = async (overrideName?: string) => {
    const name = (overrideName ?? mateNameInput).trim();
    if (!name) return;
    await addMate(name);
    if (!overrideName) setMateNameInput('');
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
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Mates</Text>
            <Text style={styles.subtitle}>
              {activeTable
                ? activeTable.session.title
                : 'Track rounds & split the bill'}
            </Text>
          </View>

          <GlassContainer spacing={8} style={styles.toolbarGroup}>
            {sessions.length > 0 && (
              <Pressable
                onPress={() => setHistoryOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Table history"
              >
                <GlassSurface glassStyle="regular" interactive style={styles.iconBtn}>
                  <SymbolIcon
                    name="clock.arrow.circlepath"
                    size={19}
                    color={COLORS.label}
                  />
                </GlassSurface>
              </Pressable>
            )}
            <Pressable
              onPress={() => setNewTableOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Start new table"
            >
              <GlassSurface glassStyle="regular" interactive style={styles.iconBtn}>
                <SymbolIcon name="plus" size={20} color={COLORS.label} />
              </GlassSurface>
            </Pressable>
          </GlassContainer>
        </View>

        {!activeTable || !bill ? (
          <View style={[styles.emptyCard, { backgroundColor: cardBg }]}>
            <SymbolIcon name="person.2.fill" size={30} color={theme.accentHex} />
            <Text style={styles.emptyTitle}>Out for a beer?</Text>
            <Text style={styles.emptySubtitle}>
              Start a table to count everyone’s drinks, split the bill cleanly, and
              auto-log your own drinks to Today.
            </Text>
            <Pressable
              style={[styles.primaryBtn, { backgroundColor: theme.accentHex }]}
              onPress={() => setNewTableOpen(true)}
            >
              <Text style={styles.primaryBtnText}>Start a Table</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* Summary Banner */}
            <View
              style={[
                styles.summaryCard,
                { backgroundColor: cardBg, borderColor: theme.borderTint },
              ]}
            >
              <View style={styles.summaryTop}>
                <View>
                  <Text style={styles.summaryLabel}>Table total</Text>
                  <Text style={styles.summaryTotal}>
                    {formatMoney(bill.grandTotalMinor, activeTable.session.currencyCode)}
                  </Text>
                </View>
                <View style={styles.summaryRight}>
                  <Text style={styles.summaryLabel}>Unpaid</Text>
                  <Text
                    style={[
                      styles.summaryUnpaid,
                      { color: bill.unpaidMinor === 0 ? COLORS.paid : COLORS.label },
                    ]}
                  >
                    {formatMoney(bill.unpaidMinor, activeTable.session.currencyCode)}
                  </Text>
                </View>
              </View>

              <Text style={styles.summaryMeta}>
                {bill.totalDrinks} drinks
                {activeTable.session.tipPercent > 0
                  ? ` · incl. ${activeTable.session.tipPercent}% tip`
                  : ''}
                {activeTable.session.settledAt ? ' · Settled' : ''}
              </Text>
            </View>

            {/* Menu Chips */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Drink Menu (tap to edit price)</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {activeTable.menuItems.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => openMenuEditor(item)}
                    style={[styles.menuChip, { backgroundColor: cardBg }]}
                  >
                    <Text style={styles.menuChipName}>{item.name}</Text>
                    <Text style={styles.menuChipPrice}>
                      {formatMoney(item.priceMinor, activeTable.session.currencyCode)}
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => openMenuEditor(null)}
                  style={[styles.menuChipAdd, { backgroundColor: COLORS.fillSoft }]}
                >
                  <SymbolIcon name="plus" size={14} color={COLORS.label} />
                  <Text style={styles.menuChipAddText}>Add Drink</Text>
                </Pressable>
              </ScrollView>
            </View>

            {/* Mate Cards */}
            <View style={styles.matesList}>
              {bill.participants.map((pBill) => {
                const { participant } = pBill;
                const usualItem =
                  activeTable.menuItems.find(
                    (m) => m.id === participant.lastMenuItemId
                  ) ?? activeTable.menuItems[0];

                return (
                  <View
                    key={participant.id}
                    style={[styles.mateCard, { backgroundColor: cardBg }]}
                  >
                    <View style={styles.mateTop}>
                      <View style={styles.mateIdentity}>
                        <View style={styles.mateNameRow}>
                          <Text style={styles.mateName}>
                            {participant.displayName}
                          </Text>
                          {participant.isSelf && (
                            <View style={styles.syncTag}>
                              <Text style={styles.syncTagText}>Syncs Today</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.mateItems}>
                          {pBill.itemized.length === 0
                            ? 'No drinks yet'
                            : pBill.itemized
                                .map((it) => `${it.count} ${it.name}`)
                                .join(' · ')}
                        </Text>
                      </View>

                      <View style={styles.mateRight}>
                        <Text style={styles.mateOwed}>
                          {formatMoney(pBill.totalMinor, activeTable.session.currencyCode)}
                        </Text>
                        <Pressable
                          onPress={() => void setMatePaid(participant.id, !participant.isPaid)}
                          style={[
                            styles.paidPill,
                            pBill.isPaid && styles.paidPillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.paidPillText,
                              pBill.isPaid && styles.paidPillTextActive,
                            ]}
                          >
                            {pBill.isPaid ? 'Paid' : 'Unpaid'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>

                    {/* Quick drink tap row */}
                    <View style={styles.mateActionsRow}>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.drinkTapRow}
                      >
                        {activeTable.menuItems.map((item) => (
                          <Pressable
                            key={item.id}
                            onPress={() => void logMateDrink(participant.id, item.id)}
                            style={styles.drinkTapChip}
                          >
                            <Text style={styles.drinkTapChipText}>+1 {item.name}</Text>
                          </Pressable>
                        ))}
                      </ScrollView>

                      <View style={styles.mateIconControls}>
                        {pBill.totalDrinks > 0 && (
                          <Pressable
                            onPress={() => void undoMateDrink(participant.id)}
                            style={styles.smallCircleBtn}
                            accessibilityLabel={`Undo last drink for ${participant.displayName}`}
                          >
                            <SymbolIcon
                              name="minus"
                              size={15}
                              color={COLORS.labelSecondary}
                            />
                          </Pressable>
                        )}
                        {usualItem && (
                          <Pressable
                            onPress={() =>
                              void logMateDrink(participant.id, usualItem.id)
                            }
                            style={[
                              styles.repeatBtn,
                              { backgroundColor: theme.accentHex },
                            ]}
                            accessibilityLabel={`Add another ${usualItem.name} for ${participant.displayName}`}
                          >
                            <SymbolIcon name="plus" size={16} color="#050914" />
                          </Pressable>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Add Mate */}
            <View style={[styles.addMateCard, { backgroundColor: cardBg }]}>
              <View style={styles.addMateRow}>
                <TextInput
                  value={mateNameInput}
                  onChangeText={setMateNameInput}
                  placeholder="Add mate (e.g. Alex)"
                  placeholderTextColor={COLORS.labelTertiary}
                  style={styles.mateInput}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleAddMate()}
                />
                <Pressable
                  style={styles.addMateBtn}
                  onPress={() => void handleAddMate()}
                >
                  <Text style={styles.addMateBtnText}>Add</Text>
                </Pressable>
              </View>
              {regularSuggestions.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {regularSuggestions.map((m) => (
                    <Pressable
                      key={m.id}
                      onPress={() => void handleAddMate(m.name)}
                      style={styles.regularChip}
                    >
                      <Text style={styles.regularChipText}>+ {m.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* Tip & Settle Controls (floating Liquid Glass pills) */}
            <View style={styles.footerControls}>
              <GlassSurface glassStyle="regular" style={styles.tipBar}>
                <Text style={styles.tipLabel}>Tip</Text>
                <View style={styles.tipOptions}>
                  {TIP_OPTIONS.map((pct) => {
                    const active = activeTable.session.tipPercent === pct;
                    return (
                      <Pressable
                        key={pct}
                        onPress={() => void setTableTip(pct)}
                        style={[
                          styles.tipPill,
                          active && { backgroundColor: COLORS.fillStrong },
                        ]}
                      >
                        <Text
                          style={[
                            styles.tipPillText,
                            active && { color: COLORS.label, fontWeight: '700' },
                          ]}
                        >
                          {pct}%
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </GlassSurface>

              {activeTable.session.settledAt === null ? (
                <Pressable
                  onPress={() => void settleActiveTable()}
                  style={[styles.settleBtn, { backgroundColor: theme.accentHex }]}
                >
                  <Text style={styles.settleBtnText}>Settle Night</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => void reopenTable(activeTable.session.id)}
                  style={styles.reopenBtn}
                >
                  <Text style={styles.reopenBtnText}>Reopen Table</Text>
                </Pressable>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* New Table Modal */}
      <Modal
        visible={newTableOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNewTableOpen(false)}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setNewTableOpen(false)}
          >
          <Pressable style={styles.sheetCard} onPress={() => {}}>
            <Text style={styles.sheetTitle}>New Table</Text>
            <TextInput
              value={tableTitleInput}
              onChangeText={setTableTitleInput}
              placeholder="Friday · Corner Pub"
              placeholderTextColor={COLORS.labelTertiary}
              style={styles.sheetInput}
              autoFocus
            />
            <Pressable
              style={[styles.primaryBtn, { backgroundColor: theme.accentHex }]}
              onPress={() => void handleCreateTable()}
            >
              <Text style={styles.primaryBtnText}>
                Start Table ({settings.defaultCurrency})
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
        </GestureHandlerRootView>
      </Modal>

      {/* Menu Item Editor Modal */}
      <Modal
        visible={menuModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuModalOpen(false)}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setMenuModalOpen(false)}
          >
          <Pressable style={styles.sheetCard} onPress={() => {}}>
            <Text style={styles.sheetTitle}>
              {editingMenuItem ? 'Edit Drink' : 'Add Drink'}
            </Text>
            <TextInput
              value={menuNameInput}
              onChangeText={setMenuNameInput}
              placeholder="Drink name (e.g. Beer)"
              placeholderTextColor={COLORS.labelTertiary}
              style={styles.sheetInput}
            />
            <TextInput
              value={menuPriceInput}
              onChangeText={setMenuPriceInput}
              placeholder={`Price (${activeTable?.session.currencyCode ?? settings.defaultCurrency})`}
              placeholderTextColor={COLORS.labelTertiary}
              keyboardType="decimal-pad"
              style={styles.sheetInput}
            />
            <Text style={styles.sheetSubLabel}>Sync my drinks to tracker:</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              <Pressable
                onPress={() => setMenuTrackerId(null)}
                style={[
                  styles.regularChip,
                  menuTrackerId === null && {
                    borderColor: theme.accentHex,
                    backgroundColor: `${theme.accentHex}22`,
                  },
                ]}
              >
                <Text style={styles.regularChipText}>None</Text>
              </Pressable>
              {trackers.map((t) => (
                <Pressable
                  key={t.id}
                  onPress={() => setMenuTrackerId(t.id)}
                  style={[
                    styles.regularChip,
                    menuTrackerId === t.id && {
                      borderColor: t.color,
                      backgroundColor: `${t.color}22`,
                    },
                  ]}
                >
                  <Text style={styles.regularChipText}>{t.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable
              style={[styles.primaryBtn, { backgroundColor: theme.accentHex }]}
              onPress={() => void handleSaveMenuItem()}
            >
              <Text style={styles.primaryBtnText}>Save Drink</Text>
            </Pressable>
          </Pressable>
        </Pressable>
        </GestureHandlerRootView>
      </Modal>

      {/* Table History Modal */}
      <Modal
        visible={historyOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setHistoryOpen(false)}
          >
          <Pressable style={styles.sheetCard} onPress={() => {}}>
            <Text style={styles.sheetTitle}>Tables</Text>
            <ScrollView style={{ maxHeight: 320 }}>
              {sessions.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={async () => {
                    await selectTableSession(s.id);
                    setHistoryOpen(false);
                  }}
                  style={styles.historyRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyTitle}>{s.title}</Text>
                    <Text style={styles.historyMeta}>
                      {new Date(s.startedAt).toLocaleDateString()} ·{' '}
                      {s.settledAt ? 'Settled' : 'Open'}
                    </Text>
                  </View>
                  {activeTable?.session.id === s.id && (
                    <SymbolIcon
                      name="checkmark.circle.fill"
                      size={18}
                      color={theme.accentHex}
                    />
                  )}
                </Pressable>
              ))}
            </ScrollView>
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
    fontSize: 21,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: COLORS.labelSecondary,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 21,
  },
  primaryBtn: {
    minHeight: 46,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#050914',
    fontSize: 15,
    fontWeight: '700',
  },
  summaryCard: {
    borderRadius: RADII.xl,
    padding: SPACING.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
    gap: SPACING.xs,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  summaryRight: {
    alignItems: 'flex-end',
  },
  summaryLabel: {
    color: COLORS.labelSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  summaryTotal: {
    color: COLORS.label,
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  summaryUnpaid: {
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  summaryMeta: {
    color: COLORS.labelTertiary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  sectionBlock: {
    gap: SPACING.sm,
  },
  sectionLabel: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingRight: SPACING.lg,
  },
  menuChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
  },
  menuChipName: {
    color: COLORS.label,
    fontSize: 14,
    fontWeight: '600',
  },
  menuChipPrice: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  menuChipAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.pill,
  },
  menuChipAddText: {
    color: COLORS.label,
    fontSize: 14,
    fontWeight: '500',
  },
  matesList: {
    gap: SPACING.md,
  },
  mateCard: {
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
    gap: SPACING.md,
  },
  mateTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  mateIdentity: {
    flex: 1,
    gap: 3,
  },
  mateNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  mateName: {
    color: COLORS.label,
    fontSize: 18,
    fontWeight: '700',
  },
  syncTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(45, 226, 166, 0.16)',
  },
  syncTagText: {
    color: '#2DE2A6',
    fontSize: 11,
    fontWeight: '600',
  },
  mateItems: {
    color: COLORS.labelSecondary,
    fontSize: 13,
  },
  mateRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  mateOwed: {
    color: COLORS.label,
    fontSize: 19,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  paidPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.fillSoft,
  },
  paidPillActive: {
    backgroundColor: 'rgba(45, 226, 166, 0.2)',
  },
  paidPillText: {
    color: COLORS.labelSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  paidPillTextActive: {
    color: '#2DE2A6',
  },
  mateActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  drinkTapRow: {
    flexDirection: 'row',
    gap: 6,
  },
  drinkTapChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.fillSoft,
    justifyContent: 'center',
  },
  drinkTapChipText: {
    color: COLORS.label,
    fontSize: 13,
    fontWeight: '600',
  },
  mateIconControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.fillSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMateCard: {
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
    gap: SPACING.sm,
  },
  addMateRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  mateInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fillSoft,
    color: COLORS.label,
    fontSize: 15,
  },
  addMateBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADII.md,
    backgroundColor: COLORS.fillStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMateBtnText: {
    color: COLORS.label,
    fontSize: 15,
    fontWeight: '600',
  },
  regularChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.fillSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.cardBorder,
    justifyContent: 'center',
  },
  regularChipText: {
    color: COLORS.labelSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  footerControls: {
    gap: SPACING.md,
  },
  tipBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: SPACING.lg,
    paddingRight: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADII.pill,
    overflow: 'hidden',
  },
  tipLabel: {
    color: COLORS.labelSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  tipOptions: {
    flexDirection: 'row',
    gap: 4,
  },
  tipPill: {
    minWidth: 52,
    minHeight: 36,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipPillText: {
    color: COLORS.labelSecondary,
    fontSize: 14,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  settleBtn: {
    minHeight: 48,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settleBtnText: {
    color: '#050914',
    fontSize: 16,
    fontWeight: '700',
  },
  reopenBtn: {
    minHeight: 48,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.fillStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reopenBtnText: {
    color: COLORS.label,
    fontSize: 16,
    fontWeight: '600',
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
  sheetSubLabel: {
    color: COLORS.labelSecondary,
    fontSize: 13,
  },
  sheetInput: {
    minHeight: 46,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.fillSoft,
    color: COLORS.label,
    fontSize: 16,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.separator,
  },
  historyTitle: {
    color: COLORS.label,
    fontSize: 16,
    fontWeight: '600',
  },
  historyMeta: {
    color: COLORS.labelSecondary,
    fontSize: 12,
  },
});
