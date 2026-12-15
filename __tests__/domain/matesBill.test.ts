import {
  calculateTableSummary,
  formatMinorForInput,
  formatMoney,
  getCurrencyDecimals,
  parsePriceInputToMinor,
} from '../../src/domain/matesBill';
import type { TableEntry, TableMenuItem, TableParticipant } from '../../src/domain/types';

const menuItems: TableMenuItem[] = [
  { id: 'm-beer', sessionId: 's1', name: 'Beer', priceMinor: 450, linkedTrackerId: 't-beer', sortOrder: 0 },
  { id: 'm-shot', sessionId: 's1', name: 'Shot', priceMinor: 500, linkedTrackerId: 't-shot', sortOrder: 1 },
];

const participants: TableParticipant[] = [
  { id: 'p-me', sessionId: 's1', mateId: 'mate-me', displayName: 'Me', isSelf: true, isPaid: false, lastMenuItemId: 'm-beer' },
  { id: 'p-alex', sessionId: 's1', mateId: 'mate-alex', displayName: 'Alex', isSelf: false, isPaid: true, lastMenuItemId: 'm-shot' },
];

describe('matesBill', () => {
  it('parses decimal and comma price inputs into integer minor units', () => {
    expect(parsePriceInputToMinor('4.50', 'EUR')).toBe(450);
    expect(parsePriceInputToMinor('4,5', 'EUR')).toBe(450);
    expect(parsePriceInputToMinor('65', 'CZK')).toBe(6500);
    expect(parsePriceInputToMinor('600', 'JPY')).toBe(600);
    expect(parsePriceInputToMinor('-5', 'EUR')).toBeNull();
    expect(parsePriceInputToMinor('abc', 'EUR')).toBeNull();
    expect(formatMinorForInput(450, 'EUR')).toBe('4.50');
    expect(formatMinorForInput(600, 'JPY')).toBe('600');
  });

  it('handles zero-decimal vs two-decimal currencies', () => {
    expect(getCurrencyDecimals('JPY')).toBe(0);
    expect(getCurrencyDecimals('EUR')).toBe(2);
    expect(formatMoney(450, 'EUR', 'en-IE')).toContain('4.50');
    expect(formatMoney(600, 'JPY', 'en-US')).toContain('600');
  });

  it('splits drinks, tip %, paid vs unpaid balances accurately using snapshots', () => {
    const entries: TableEntry[] = [
      // Me: 2 beers at original 4.50 + 1 beer at raised happy-hour-ended price 5.00 = 14.00
      { id: 'te1', sessionId: 's1', participantId: 'p-me', menuItemId: 'm-beer', priceMinorSnapshot: 450, timestamp: 1 },
      { id: 'te2', sessionId: 's1', participantId: 'p-me', menuItemId: 'm-beer', priceMinorSnapshot: 450, timestamp: 2 },
      { id: 'te3', sessionId: 's1', participantId: 'p-me', menuItemId: 'm-beer', priceMinorSnapshot: 500, timestamp: 3 },
      // Alex: 1 beer (4.50) + 2 shots (10.00) = 14.50
      { id: 'te4', sessionId: 's1', participantId: 'p-alex', menuItemId: 'm-beer', priceMinorSnapshot: 450, timestamp: 4 },
      { id: 'te5', sessionId: 's1', participantId: 'p-alex', menuItemId: 'm-shot', priceMinorSnapshot: 500, timestamp: 5 },
      { id: 'te6', sessionId: 's1', participantId: 'p-alex', menuItemId: 'm-shot', priceMinorSnapshot: 500, timestamp: 6 },
    ];

    const bill = calculateTableSummary(participants, menuItems, entries, 10);
    expect(bill.totalDrinks).toBe(6);
    expect(bill.subtotalMinor).toBe(2850);
    expect(bill.tipMinor).toBe(140 + 145);
    expect(bill.grandTotalMinor).toBe(3135);

    const meBill = bill.participants[0];
    expect(meBill.subtotalMinor).toBe(1400);
    expect(meBill.tipMinor).toBe(140);
    expect(meBill.totalMinor).toBe(1540);
    expect(meBill.itemized).toEqual([
      { menuItemId: 'm-beer', name: 'Beer', count: 3, subtotalMinor: 1400 },
    ]);

    const alexBill = bill.participants[1];
    expect(alexBill.subtotalMinor).toBe(1450);
    expect(alexBill.tipMinor).toBe(145);
    expect(alexBill.totalMinor).toBe(1595);

    // Alex is paid, Me is unpaid
    expect(bill.paidMinor).toBe(1595);
    expect(bill.unpaidMinor).toBe(1540);
  });

  it('rounds odd tips cleanly with 0% / 15%', () => {
    const entries: TableEntry[] = [
      { id: 'te1', sessionId: 's1', participantId: 'p-me', menuItemId: 'm-beer', priceMinorSnapshot: 333, timestamp: 1 },
    ];
    expect(calculateTableSummary([participants[0]], menuItems, entries, 0).tipMinor).toBe(0);
    expect(calculateTableSummary([participants[0]], menuItems, entries, 15).tipMinor).toBe(50);
  });
});
