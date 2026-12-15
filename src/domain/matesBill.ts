import type { TableEntry, TableMenuItem, TableParticipant } from './types';

const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK']);

export interface CurrencyOption {
  code: string;
  label: string;
  symbol: string;
}

export const SUPPORTED_CURRENCIES: readonly CurrencyOption[] = [
  { code: 'EUR', label: 'Euro', symbol: '€' },
  { code: 'USD', label: 'US Dollar', symbol: '$' },
  { code: 'GBP', label: 'British Pound', symbol: '£' },
  { code: 'CZK', label: 'Czech Koruna', symbol: 'Kč' },
  { code: 'PLN', label: 'Polish Zloty', symbol: 'zł' },
  { code: 'CHF', label: 'Swiss Franc', symbol: 'CHF' },
  { code: 'SEK', label: 'Swedish Krona', symbol: 'kr' },
  { code: 'NOK', label: 'Norwegian Krone', symbol: 'kr' },
  { code: 'DKK', label: 'Danish Krone', symbol: 'kr' },
  { code: 'CAD', label: 'Canadian Dollar', symbol: 'CA$' },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$' },
  { code: 'JPY', label: 'Japanese Yen', symbol: '¥' },
];

export interface ItemizedDrink {
  menuItemId: string;
  name: string;
  count: number;
  subtotalMinor: number;
}

export interface ParticipantBill {
  participant: TableParticipant;
  itemized: ItemizedDrink[];
  totalDrinks: number;
  subtotalMinor: number;
  tipMinor: number;
  totalMinor: number;
  isPaid: boolean;
}

export interface TableBillSummary {
  participants: ParticipantBill[];
  totalDrinks: number;
  subtotalMinor: number;
  tipMinor: number;
  grandTotalMinor: number;
  paidMinor: number;
  unpaidMinor: number;
}

export function getCurrencyDecimals(currencyCode: string): number {
  return ZERO_DECIMAL_CURRENCIES.has(currencyCode.toUpperCase()) ? 0 : 2;
}

export function formatMoney(
  minorUnits: number,
  currencyCode: string,
  locale?: string
): string {
  const code = currencyCode.toUpperCase();
  const decimals = getCurrencyDecimals(code);
  const major = minorUnits / 10 ** decimals;

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(major);
  } catch {
    return `${major.toFixed(decimals)} ${code}`;
  }
}

/**
 * Parses user-typed price strings ("4.50", "4,50", "65") into integer minor units.
 * Returns null for invalid or negative inputs.
 */
export function parsePriceInputToMinor(
  input: string,
  currencyCode: string
): number | null {
  const normalized = input.trim().replace(/\s+/g, '').replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }
  const decimals = getCurrencyDecimals(currencyCode);
  return Math.round(value * 10 ** decimals);
}

export function formatMinorForInput(minorUnits: number, currencyCode: string): string {
  const decimals = getCurrencyDecimals(currencyCode);
  const major = minorUnits / 10 ** decimals;
  return decimals === 0 ? String(Math.round(major)) : major.toFixed(decimals);
}

/**
 * Computes exact per-mate and table-wide totals using integer minor units
 * and each entry's historical `priceMinorSnapshot`.
 */
export function calculateTableSummary(
  participants: TableParticipant[],
  menuItems: TableMenuItem[],
  entries: TableEntry[],
  tipPercent: number
): TableBillSummary {
  const safeTip = Math.max(0, Math.min(100, Number.isFinite(tipPercent) ? tipPercent : 0));
  const menuMap = new Map<string, TableMenuItem>();
  for (const item of menuItems) {
    menuMap.set(item.id, item);
  }

  const entriesByParticipant = new Map<string, TableEntry[]>();
  for (const entry of entries) {
    const list = entriesByParticipant.get(entry.participantId) ?? [];
    list.push(entry);
    entriesByParticipant.set(entry.participantId, list);
  }

  let totalDrinks = 0;
  let subtotalMinor = 0;
  let tipMinor = 0;
  let paidMinor = 0;

  const participantBills: ParticipantBill[] = participants.map((participant) => {
    const pEntries = entriesByParticipant.get(participant.id) ?? [];
    const grouped = new Map<string, ItemizedDrink>();
    let pSubtotal = 0;

    for (const entry of pEntries) {
      const menuItem = menuMap.get(entry.menuItemId);
      const existing = grouped.get(entry.menuItemId);
      if (existing) {
        existing.count += 1;
        existing.subtotalMinor += entry.priceMinorSnapshot;
      } else {
        grouped.set(entry.menuItemId, {
          menuItemId: entry.menuItemId,
          name: menuItem?.name ?? 'Drink',
          count: 1,
          subtotalMinor: entry.priceMinorSnapshot,
        });
      }
      pSubtotal += entry.priceMinorSnapshot;
    }

    const pTip = Math.round((pSubtotal * safeTip) / 100);
    const pTotal = pSubtotal + pTip;

    totalDrinks += pEntries.length;
    subtotalMinor += pSubtotal;
    tipMinor += pTip;
    if (participant.isPaid) {
      paidMinor += pTotal;
    }

    return {
      participant,
      itemized: Array.from(grouped.values()),
      totalDrinks: pEntries.length,
      subtotalMinor: pSubtotal,
      tipMinor: pTip,
      totalMinor: pTotal,
      isPaid: participant.isPaid,
    };
  });

  const grandTotalMinor = subtotalMinor + tipMinor;
  const unpaidMinor = Math.max(0, grandTotalMinor - paidMinor);

  return {
    participants: participantBills,
    totalDrinks,
    subtotalMinor,
    tipMinor,
    grandTotalMinor,
    paidMinor,
    unpaidMinor,
  };
}
