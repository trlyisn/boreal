export type AuroraThemeId = 'northern' | 'velvet' | 'dusk' | 'arctic' | 'phosphor';

export type LogSource = 'app' | 'widget' | 'mates';

export interface Tracker {
  id: string;
  name: string;
  unit: string;
  symbol: string;
  color: string;
  softDailyCap: number | null;
  softWeeklyCap: number | null;
  pinnedToWidget: boolean;
  sortOrder: number;
  archived: boolean;
  createdAt: number;
}

export interface LogEntry {
  id: string;
  trackerId: string;
  timestamp: number;
  amount: number;
  note: string | null;
  source: LogSource;
  linkedTableEntryId: string | null;
}

export interface Mate {
  id: string;
  name: string;
  isSelf: boolean;
  isRegular: boolean;
  createdAt: number;
}

export interface TableSession {
  id: string;
  title: string;
  currencyCode: string;
  tipPercent: number;
  startedAt: number;
  settledAt: number | null;
}

export interface TableMenuItem {
  id: string;
  sessionId: string;
  name: string;
  priceMinor: number;
  linkedTrackerId: string | null;
  sortOrder: number;
}

export interface TableParticipant {
  id: string;
  sessionId: string;
  mateId: string;
  displayName: string;
  isSelf: boolean;
  isPaid: boolean;
  lastMenuItemId: string | null;
}

export interface TableEntry {
  id: string;
  sessionId: string;
  participantId: string;
  menuItemId: string;
  priceMinorSnapshot: number;
  timestamp: number;
}

export interface AppSettings {
  auroraTheme: AuroraThemeId;
  rolloverHour: number;
  defaultCurrency: string;
  buddyNudges: string[];
  secretThemeUnlocked?: boolean;
}

export interface BuddyNudge {
  trackerId: string;
  trackerName: string;
  phrase: string;
  reason: 'daily' | 'weekly';
  current: number;
  cap: number;
}

export interface WidgetTrackerItem {
  id: string;
  name: string;
  unit: string;
  symbol: string;
  color: string;
  count: number;
  softDailyCap: number | null;
}

export interface WidgetSnapshot {
  version: 1;
  generatedAt: number;
  dayKey: string;
  rolloverHour: number;
  todayTotal: number;
  nudgePhrase: string | null;
  palette: {
    base: string;
    ribbon1: string;
    ribbon2: string;
    ribbon3: string;
  };
  trackers: WidgetTrackerItem[];
  buddyPhrases: string[];
}

export interface PendingWidgetLog {
  id: string;
  trackerId: string;
  timestamp: number;
  amount: number;
}

export interface DatabaseDump {
  trackers: Tracker[];
  logEntries: LogEntry[];
  mates: Mate[];
  tableSessions: TableSession[];
  tableMenuItems: TableMenuItem[];
  tableParticipants: TableParticipant[];
  tableEntries: TableEntry[];
  settings: AppSettings;
}

export interface BackupEnvelope {
  app: 'boreal';
  schemaVersion: number;
  appVersion: string;
  exportedAt: number;
  data: DatabaseDump;
}

export interface ActiveTableView {
  session: TableSession;
  menuItems: TableMenuItem[];
  participants: TableParticipant[];
  entries: TableEntry[];
}
