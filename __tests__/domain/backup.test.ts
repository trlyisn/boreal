import { BACKUP_SCHEMA_VERSION, parseAndValidateBackup, serializeBackup } from '../../src/domain/backup';
import type { DatabaseDump } from '../../src/domain/types';

const sampleDump: DatabaseDump = {
  trackers: [
    {
      id: 't-beer',
      name: 'Beer',
      unit: 'pint',
      symbol: 'mug.fill',
      color: '#2DE2A6',
      softDailyCap: 4,
      softWeeklyCap: null,
      pinnedToWidget: true,
      sortOrder: 0,
      archived: false,
      createdAt: 100,
    },
  ],
  logEntries: [
    {
      id: 'e1',
      trackerId: 't-beer',
      timestamp: 200,
      amount: 1,
      note: 'cold one',
      source: 'app',
      linkedTableEntryId: null,
    },
  ],
  mates: [{ id: 'm-me', name: 'Me', isSelf: true, isRegular: true, createdAt: 100 }],
  tableSessions: [
    { id: 's1', title: 'Friday Pub', currencyCode: 'EUR', tipPercent: 10, startedAt: 200, settledAt: null },
  ],
  tableMenuItems: [
    { id: 'mi1', sessionId: 's1', name: 'Beer', priceMinor: 450, linkedTrackerId: 't-beer', sortOrder: 0 },
  ],
  tableParticipants: [
    { id: 'p1', sessionId: 's1', mateId: 'm-me', displayName: 'Me', isSelf: true, isPaid: false, lastMenuItemId: 'mi1' },
  ],
  tableEntries: [
    { id: 'te1', sessionId: 's1', participantId: 'p1', menuItemId: 'mi1', priceMinorSnapshot: 450, timestamp: 200 },
  ],
  settings: {
    auroraTheme: 'northern',
    rolloverHour: 4,
    defaultCurrency: 'EUR',
    buddyNudges: ['yo maybe u good for now'],
  },
};

describe('backup', () => {
  it('round-trips a valid database dump', () => {
    const raw = serializeBackup(sampleDump, '1.0.0', 999);
    const result = parseAndValidateBackup(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.envelope.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
      expect(result.envelope.appVersion).toBe('1.0.0');
      expect(result.envelope.data).toEqual(sampleDump);
    }
  });

  it('rejects malformed JSON', () => {
    const result = parseAndValidateBackup('{not json');
    expect(result.ok).toBe(false);
  });

  it('rejects non-Boreal files and unsupported schema versions', () => {
    expect(parseAndValidateBackup(JSON.stringify({ app: 'other', schemaVersion: 1 })).ok).toBe(false);
    expect(parseAndValidateBackup(JSON.stringify({ app: 'boreal', schemaVersion: 99 })).ok).toBe(false);
  });

  it('rejects missing arrays or corrupted record fields', () => {
    const broken = {
      app: 'boreal',
      schemaVersion: 1,
      data: { ...sampleDump, trackers: [{ id: 123 }] },
    };
    expect(parseAndValidateBackup(JSON.stringify(broken)).ok).toBe(false);

    const missingLogs = {
      app: 'boreal',
      schemaVersion: 1,
      data: { ...sampleDump, logEntries: 'oops' },
    };
    expect(parseAndValidateBackup(JSON.stringify(missingLogs)).ok).toBe(false);
  });
});
