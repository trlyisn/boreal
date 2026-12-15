import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo, AppState, Linking } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as Localization from 'expo-localization';
import { openBorealDatabase } from '@/db/database';
import type { SqlExecutor } from '@/db/executor';
import {
  addLogEntry,
  addMateToSession,
  addTableDrink,
  createTableSession,
  createTracker,
  deleteLogEntry,
  deleteTracker,
  exportDatabaseDump,
  getAllLogEntries,
  getAllMates,
  getAllTrackers,
  getSettings,
  getTableSessions,
  getTableView,
  importDatabaseDump,
  insertPendingWidgetEntries,
  toggleParticipantPaid,
  undoLastTableDrink,
  updateLogEntryNote,
  updateSettings,
  updateTableSessionMeta,
  updateTracker,
  upsertTableMenuItem,
  type DefaultMenuPreset,
  type TrackerInput,
} from '@/db/repositories';
import { DEFAULT_BUDDY_NUDGES, evaluateBuddyNudge } from '@/domain/nudges';
import { getDayRange, getEffectiveDayKey, getWeekRange } from '@/domain/rollover';
import { computeCountsByTracker } from '@/domain/stats';
import type {
  ActiveTableView,
  AppSettings,
  BuddyNudge,
  DatabaseDump,
  LogEntry,
  Mate,
  PendingWidgetLog,
  TableSession,
  Tracker,
} from '@/domain/types';
import { buildWidgetSnapshot, reconcilePendingWidgetLogs } from '@/domain/widgetSync';
import {
  drainPendingWidgetLogsRaw,
  getActiveAppGroup,
  saveWidgetSnapshot,
} from '../../modules/boreal-widget-bridge/src';

export interface UndoBanner {
  id: string;
  entryId: string;
  label: string;
  color: string;
}

export interface BloomEvent {
  seq: number;
  color: string;
}

interface BorealContextValue {
  ready: boolean;
  trackers: Tracker[];
  allTrackers: Tracker[];
  entries: LogEntry[];
  mates: Mate[];
  sessions: TableSession[];
  activeTable: ActiveTableView | null;
  settings: AppSettings;
  todayDayKey: string;
  todayCounts: Record<string, number>;
  weekCounts: Record<string, number>;
  activeNudge: BuddyNudge | null;
  undoBanner: UndoBanner | null;
  bloomEvent: BloomEvent;
  activeAppGroup: string | null;
  reduceMotion: boolean;
  reduceTransparency: boolean;
  logTracker: (trackerId: string, options?: { amount?: number; note?: string | null }) => Promise<void>;
  decrementTrackerToday: (trackerId: string) => Promise<void>;
  undoLastAction: () => Promise<void>;
  dismissUndo: () => void;
  updateEntryNote: (entryId: string, note: string | null) => Promise<void>;
  removeEntry: (entryId: string) => Promise<void>;
  saveTracker: (input: TrackerInput, existingId?: string) => Promise<void>;
  removeTracker: (id: string) => Promise<void>;
  saveSettings: (patch: Partial<AppSettings>) => Promise<void>;
  selectTableSession: (sessionId: string) => Promise<void>;
  startNewTable: (input: {
    title: string;
    currencyCode: string;
    menuPresets?: DefaultMenuPreset[];
    mateNames?: string[];
  }) => Promise<string>;
  addMate: (name: string) => Promise<void>;
  saveMenuItem: (input: {
    id?: string;
    name: string;
    priceMinor: number;
    linkedTrackerId: string | null;
  }) => Promise<void>;
  logMateDrink: (participantId: string, menuItemId: string) => Promise<void>;
  undoMateDrink: (participantId: string, menuItemId?: string) => Promise<void>;
  setMatePaid: (participantId: string, isPaid: boolean) => Promise<void>;
  setTableTip: (tipPercent: number) => Promise<void>;
  renameTable: (title: string) => Promise<void>;
  settleActiveTable: () => Promise<void>;
  reopenTable: (sessionId: string) => Promise<void>;
  getExportDump: () => Promise<DatabaseDump>;
  restoreBackupDump: (dump: DatabaseDump) => Promise<void>;
  triggerBloom: (color: string) => void;
}

const BorealContext = createContext<BorealContextValue | null>(null);

const DEFAULT_SETTINGS: AppSettings = {
  auroraTheme: 'northern',
  rolloverHour: 4,
  defaultCurrency: 'EUR',
  buddyNudges: [...DEFAULT_BUDDY_NUDGES],
};

function detectDefaultCurrency(): string {
  try {
    const code = Localization.getLocales()[0]?.currencyCode;
    return code && code.length === 3 ? code.toUpperCase() : 'EUR';
  } catch {
    return 'EUR';
  }
}

export function BorealProvider({ children }: { children: React.ReactNode }) {
  const dbRef = useRef<SqlExecutor | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [ready, setReady] = useState(false);
  const [allTrackers, setAllTrackers] = useState<Tracker[]>([]);
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [mates, setMates] = useState<Mate[]>([]);
  const [sessions, setSessions] = useState<TableSession[]>([]);
  const selectedSessionIdRef = useRef<string | null>(null);
  const [activeTable, setActiveTable] = useState<ActiveTableView | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeAppGroup, setActiveAppGroup] = useState<string | null>(null);
  const [undoBanner, setUndoBanner] = useState<UndoBanner | null>(null);
  const [bloomEvent, setBloomEvent] = useState<BloomEvent>({ seq: 0, color: '#2DE2A6' });
  const [clockTick, setClockTick] = useState(() => Date.now());
  const [reduceMotion, setReduceMotion] = useState(false);
  const [reduceTransparency, setReduceTransparency] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    AccessibilityInfo.isReduceTransparencyEnabled().then(setReduceTransparency).catch(() => {});
    const motionSub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const transSub = AccessibilityInfo.addEventListener(
      'reduceTransparencyChanged',
      setReduceTransparency
    );
    return () => {
      motionSub.remove();
      transSub.remove();
    };
  }, []);

  // Periodic minute tick so rollover day changes cleanly at 4:00 AM while open
  useEffect(() => {
    const id = setInterval(() => setClockTick(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const triggerBloom = useCallback((color: string) => {
    setBloomEvent((prev) => ({ seq: prev.seq + 1, color }));
  }, []);

  const pushWidgetSnapshot = useCallback(
    (nextTrackers: Tracker[], nextEntries: LogEntry[], nextSettings: AppSettings) => {
      const snapshot = buildWidgetSnapshot(nextTrackers, nextEntries, nextSettings, Date.now());
      saveWidgetSnapshot(JSON.stringify(snapshot));
    },
    []
  );

  const reloadAll = useCallback(
    async (db: SqlExecutor, preferredSessionId?: string | null) => {
      const [loadedTrackers, loadedEntries, loadedMates, loadedSessions, loadedSettings] =
        await Promise.all([
          getAllTrackers(db, true),
          getAllLogEntries(db),
          getAllMates(db),
          getTableSessions(db),
          getSettings(db),
        ]);

      setAllTrackers(loadedTrackers);
      setEntries(loadedEntries);
      setMates(loadedMates);
      setSessions(loadedSessions);
      setSettings(loadedSettings);

      const currentSelected = selectedSessionIdRef.current;
      const targetSessionId =
        preferredSessionId !== undefined
          ? preferredSessionId
          : currentSelected && loadedSessions.some((s) => s.id === currentSelected)
          ? currentSelected
          : loadedSessions.find((s) => s.settledAt === null)?.id ??
            loadedSessions[0]?.id ??
            null;

      selectedSessionIdRef.current = targetSessionId;
      if (targetSessionId) {
        const view = await getTableView(db, targetSessionId);
        setActiveTable(view);
      } else {
        setActiveTable(null);
      }

      pushWidgetSnapshot(loadedTrackers, loadedEntries, loadedSettings);
      return { loadedTrackers, loadedEntries, loadedSettings };
    },
    [pushWidgetSnapshot]
  );

  const drainWidgetQueue = useCallback(
    async (db: SqlExecutor) => {
      setActiveAppGroup(getActiveAppGroup());
      const raw = drainPendingWidgetLogsRaw();
      if (!raw || raw === '[]') return false;

      let parsed: PendingWidgetLog[] = [];
      try {
        const data = JSON.parse(raw);
        if (Array.isArray(data)) {
          parsed = data as PendingWidgetLog[];
        }
      } catch {
        return false;
      }
      if (parsed.length === 0) return false;

      const [existingLogs, currentTrackers] = await Promise.all([
        getAllLogEntries(db),
        getAllTrackers(db, true),
      ]);
      const accepted = reconcilePendingWidgetLogs(
        parsed,
        new Set(existingLogs.map((l) => l.id)),
        new Set(currentTrackers.map((t) => t.id))
      );
      if (accepted.length === 0) return false;

      await insertPendingWidgetEntries(db, accepted);
      return true;
    },
    []
  );

  // Initial DB boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      const db = await openBorealDatabase(detectDefaultCurrency());
      if (!mounted) return;
      dbRef.current = db;
      setActiveAppGroup(getActiveAppGroup());
      await drainWidgetQueue(db);
      if (!mounted) return;
      await reloadAll(db, null);
      if (mounted) {
        setClockTick(Date.now());
        setReady(true);
      }
    })();
    return () => {
      mounted = false;
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, [drainWidgetQueue, reloadAll]);

  // Re-drain pending widget taps whenever app comes back to foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (state) => {
      if (state === 'active' && dbRef.current) {
        setClockTick(Date.now());
        const hadNew = await drainWidgetQueue(dbRef.current);
        if (hadNew) {
          await reloadAll(dbRef.current);
        } else {
          setActiveAppGroup(getActiveAppGroup());
        }
      }
    });
    return () => sub.remove();
  }, [drainWidgetQueue, reloadAll]);

  const showUndo = useCallback((banner: UndoBanner) => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoBanner(banner);
    undoTimerRef.current = setTimeout(() => {
      setUndoBanner(null);
    }, 5000);
  }, []);

  const dismissUndo = useCallback(() => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoBanner(null);
  }, []);

  const logTracker = useCallback(
    async (trackerId: string, options?: { amount?: number; note?: string | null }) => {
      const db = dbRef.current;
      if (!db) return;
      const tracker = allTrackers.find((t) => t.id === trackerId);
      if (!tracker) return;

      const amount = options?.amount ?? 1;
      const entry = await addLogEntry(db, {
        trackerId,
        amount,
        note: options?.note ?? null,
        source: 'app',
      });

      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      triggerBloom(tracker.color);
      showUndo({
        id: `${entry.id}-${Date.now()}`,
        entryId: entry.id,
        label: `+${amount} ${tracker.name}`,
        color: tracker.color,
      });

      await reloadAll(db);
    },
    [allTrackers, reloadAll, showUndo, triggerBloom]
  );

  // Deep-link fallback handler (`boreal://quick-log/<trackerId>`) when FlareStore strips App Groups
  useEffect(() => {
    if (!ready) return;
    const handleUrl = (url: string | null | undefined) => {
      if (!url) return;
      const match = /^boreal:\/\/quick-log\/([^/?#]+)/i.exec(url);
      if (match && match[1]) {
        const id = decodeURIComponent(match[1]);
        void logTracker(id);
      }
    };
    Linking.getInitialURL().then(handleUrl).catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => sub.remove();
  }, [ready, logTracker]);

  const decrementTrackerToday = useCallback(
    async (trackerId: string) => {
      const db = dbRef.current;
      if (!db) return;
      const nowDayKey = getEffectiveDayKey(Date.now(), settings.rolloverHour);
      const dayRange = getDayRange(nowDayKey, settings.rolloverHour);
      const latest = entries.find(
        (e) =>
          e.trackerId === trackerId &&
          e.timestamp >= dayRange.startMs &&
          e.timestamp < dayRange.endMs
      );
      if (!latest) return;
      await deleteLogEntry(db, latest.id);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
      await reloadAll(db);
    },
    [entries, reloadAll, settings.rolloverHour]
  );

  const undoLastAction = useCallback(async () => {
    const db = dbRef.current;
    if (!db || !undoBanner) return;
    await deleteLogEntry(db, undoBanner.entryId);
    dismissUndo();
    Haptics.selectionAsync().catch(() => {});
    await reloadAll(db);
  }, [dismissUndo, reloadAll, undoBanner]);

  const updateEntryNote = useCallback(
    async (entryId: string, note: string | null) => {
      const db = dbRef.current;
      if (!db) return;
      await updateLogEntryNote(db, entryId, note);
      await reloadAll(db);
    },
    [reloadAll]
  );

  const removeEntry = useCallback(
    async (entryId: string) => {
      const db = dbRef.current;
      if (!db) return;
      await deleteLogEntry(db, entryId);
      await reloadAll(db);
    },
    [reloadAll]
  );

  const saveTracker = useCallback(
    async (input: TrackerInput, existingId?: string) => {
      const db = dbRef.current;
      if (!db) return;
      if (existingId) {
        await updateTracker(db, existingId, input);
      } else {
        await createTracker(db, input);
      }
      await reloadAll(db);
    },
    [reloadAll]
  );

  const removeTracker = useCallback(
    async (id: string) => {
      const db = dbRef.current;
      if (!db) return;
      await deleteTracker(db, id);
      await reloadAll(db);
    },
    [reloadAll]
  );

  const saveSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const db = dbRef.current;
      if (!db) return;
      await updateSettings(db, patch);
      await reloadAll(db);
    },
    [reloadAll]
  );

  const selectTableSession = useCallback(
    async (sessionId: string) => {
      const db = dbRef.current;
      if (!db) return;
      selectedSessionIdRef.current = sessionId;
      const view = await getTableView(db, sessionId);
      setActiveTable(view);
    },
    []
  );

  const startNewTable = useCallback(
    async (input: {
      title: string;
      currencyCode: string;
      menuPresets?: DefaultMenuPreset[];
      mateNames?: string[];
    }) => {
      const db = dbRef.current;
      if (!db) return '';
      const id = await createTableSession(db, input);
      await reloadAll(db, id);
      return id;
    },
    [reloadAll]
  );

  const addMate = useCallback(
    async (name: string) => {
      const db = dbRef.current;
      if (!db || !activeTable) return;
      const defaultMenuId = activeTable.menuItems[0]?.id ?? null;
      await addMateToSession(db, activeTable.session.id, name, defaultMenuId);
      await reloadAll(db, activeTable.session.id);
    },
    [activeTable, reloadAll]
  );

  const saveMenuItem = useCallback(
    async (input: {
      id?: string;
      name: string;
      priceMinor: number;
      linkedTrackerId: string | null;
    }) => {
      const db = dbRef.current;
      if (!db || !activeTable) return;
      await upsertTableMenuItem(db, {
        ...input,
        sessionId: activeTable.session.id,
      });
      await reloadAll(db, activeTable.session.id);
    },
    [activeTable, reloadAll]
  );

  const logMateDrink = useCallback(
    async (participantId: string, menuItemId: string) => {
      const db = dbRef.current;
      if (!db || !activeTable) return;
      const { linkedLogEntryId } = await addTableDrink(
        db,
        activeTable.session.id,
        participantId,
        menuItemId
      );
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      if (linkedLogEntryId) {
        triggerBloom('#2DE2A6');
      }
      await reloadAll(db, activeTable.session.id);
    },
    [activeTable, reloadAll, triggerBloom]
  );

  const undoMateDrink = useCallback(
    async (participantId: string, menuItemId?: string) => {
      const db = dbRef.current;
      if (!db || !activeTable) return;
      await undoLastTableDrink(db, activeTable.session.id, participantId, menuItemId);
      Haptics.selectionAsync().catch(() => {});
      await reloadAll(db, activeTable.session.id);
    },
    [activeTable, reloadAll]
  );

  const setMatePaid = useCallback(
    async (participantId: string, isPaid: boolean) => {
      const db = dbRef.current;
      if (!db || !activeTable) return;
      await toggleParticipantPaid(db, participantId, isPaid);
      Haptics.selectionAsync().catch(() => {});
      await reloadAll(db, activeTable.session.id);
    },
    [activeTable, reloadAll]
  );

  const setTableTip = useCallback(
    async (tipPercent: number) => {
      const db = dbRef.current;
      if (!db || !activeTable) return;
      await updateTableSessionMeta(db, activeTable.session.id, { tipPercent });
      await reloadAll(db, activeTable.session.id);
    },
    [activeTable, reloadAll]
  );

  const renameTable = useCallback(
    async (title: string) => {
      const db = dbRef.current;
      if (!db || !activeTable) return;
      await updateTableSessionMeta(db, activeTable.session.id, { title });
      await reloadAll(db, activeTable.session.id);
    },
    [activeTable, reloadAll]
  );

  const settleActiveTable = useCallback(async () => {
    const db = dbRef.current;
    if (!db || !activeTable) return;
    await updateTableSessionMeta(db, activeTable.session.id, { settledAt: Date.now() });
    await reloadAll(db, activeTable.session.id);
  }, [activeTable, reloadAll]);

  const reopenTable = useCallback(
    async (sessionId: string) => {
      const db = dbRef.current;
      if (!db) return;
      await updateTableSessionMeta(db, sessionId, { settledAt: null });
      await reloadAll(db, sessionId);
    },
    [reloadAll]
  );

  const getExportDump = useCallback(async (): Promise<DatabaseDump> => {
    const db = dbRef.current;
    if (!db) throw new Error('Database is not ready.');
    return exportDatabaseDump(db);
  }, []);

  const restoreBackupDump = useCallback(
    async (dump: DatabaseDump) => {
      const db = dbRef.current;
      if (!db) throw new Error('Database is not ready.');
      await importDatabaseDump(db, dump);
      await reloadAll(db, null);
    },
    [reloadAll]
  );

  const trackers = useMemo(
    () => allTrackers.filter((t) => !t.archived),
    [allTrackers]
  );

  const todayDayKey = useMemo(
    () => getEffectiveDayKey(clockTick, settings.rolloverHour),
    [clockTick, settings.rolloverHour]
  );

  const todayCounts = useMemo(
    () => computeCountsByTracker(entries, getDayRange(todayDayKey, settings.rolloverHour)),
    [entries, settings.rolloverHour, todayDayKey]
  );

  const weekCounts = useMemo(
    () => computeCountsByTracker(entries, getWeekRange(todayDayKey, settings.rolloverHour)),
    [entries, settings.rolloverHour, todayDayKey]
  );

  const activeNudge = useMemo(
    () =>
      evaluateBuddyNudge(
        trackers,
        todayCounts,
        weekCounts,
        settings.buddyNudges,
        0
      ),
    [settings.buddyNudges, todayCounts, trackers, weekCounts]
  );

  const value = useMemo<BorealContextValue>(
    () => ({
      ready,
      trackers,
      allTrackers,
      entries,
      mates,
      sessions,
      activeTable,
      settings,
      todayDayKey,
      todayCounts,
      weekCounts,
      activeNudge,
      undoBanner,
      bloomEvent,
      activeAppGroup,
      reduceMotion,
      reduceTransparency,
      logTracker,
      decrementTrackerToday,
      undoLastAction,
      dismissUndo,
      updateEntryNote,
      removeEntry,
      saveTracker,
      removeTracker,
      saveSettings,
      selectTableSession,
      startNewTable,
      addMate,
      saveMenuItem,
      logMateDrink,
      undoMateDrink,
      setMatePaid,
      setTableTip,
      renameTable,
      settleActiveTable,
      reopenTable,
      getExportDump,
      restoreBackupDump,
      triggerBloom,
    }),
    [
      ready,
      trackers,
      allTrackers,
      entries,
      mates,
      sessions,
      activeTable,
      settings,
      todayDayKey,
      todayCounts,
      weekCounts,
      activeNudge,
      undoBanner,
      bloomEvent,
      activeAppGroup,
      reduceMotion,
      reduceTransparency,
      logTracker,
      decrementTrackerToday,
      undoLastAction,
      dismissUndo,
      updateEntryNote,
      removeEntry,
      saveTracker,
      removeTracker,
      saveSettings,
      selectTableSession,
      startNewTable,
      addMate,
      saveMenuItem,
      logMateDrink,
      undoMateDrink,
      setMatePaid,
      setTableTip,
      renameTable,
      settleActiveTable,
      reopenTable,
      getExportDump,
      restoreBackupDump,
      triggerBloom,
    ]
  );

  return <BorealContext.Provider value={value}>{children}</BorealContext.Provider>;
}

export function useBoreal(): BorealContextValue {
  const ctx = useContext(BorealContext);
  if (!ctx) {
    throw new Error('useBoreal must be used inside BorealProvider');
  }
  return ctx;
}
