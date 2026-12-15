import type { SFSymbol } from 'sf-symbols-typescript';

export const COLORS = {
  // Primary text on dark content cards (#0E1422 / #111827): >12:1 contrast
  label: '#F4F7FC',
  // Secondary text: >6.5:1 contrast
  labelSecondary: 'rgba(226, 234, 248, 0.78)',
  // Muted caption text: >4.8:1 contrast
  labelTertiary: 'rgba(210, 222, 242, 0.62)',
  // Dark content cards (standard material layer — NEVER Liquid Glass on content)
  cardFill: 'rgba(13, 19, 34, 0.74)',
  cardFillElevated: 'rgba(18, 26, 44, 0.84)',
  cardFillOpaque: '#111827',
  cardBorder: 'rgba(255, 255, 255, 0.11)',
  cardBorderStrong: 'rgba(255, 255, 255, 0.2)',
  // Sheet modal background
  sheetBg: '#0B101D',
  // Subtle separators and chip fills
  separator: 'rgba(255, 255, 255, 0.09)',
  fillSoft: 'rgba(255, 255, 255, 0.08)',
  fillStrong: 'rgba(255, 255, 255, 0.15)',
  // Calm positive paid indicator (no harsh alarm red anywhere)
  paid: '#2DE2A6',
  // Soft chill nudge highlight
  nudgeAccent: '#A7B8FF',
  // Destructive only inside explicit delete actions
  destructive: '#FF6B81',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
} as const;

export const TRACKER_COLOR_PRESETS: readonly string[] = [
  '#2DE2A6',
  '#29C7E8',
  '#9D7BFF',
  '#FF9E44',
  '#FF6B9E',
  '#72EFDD',
  '#5E9DFF',
  '#FFD166',
];

export const TRACKER_SYMBOL_PRESETS: readonly { name: SFSymbol; label: string }[] = [
  { name: 'mug.fill', label: 'Beer' },
  { name: 'wineglass.fill', label: 'Wine / Shot' },
  { name: 'drop.fill', label: 'Drink' },
  { name: 'capsule.fill', label: 'Snus / Pouch' },
  { name: 'cloud.fill', label: 'Vape' },
  { name: 'flame.fill', label: 'Smoke' },
  { name: 'leaf.fill', label: 'Leaf' },
  { name: 'cup.and.saucer.fill', label: 'Coffee' },
  { name: 'bolt.fill', label: 'Energy' },
  { name: 'pills.fill', label: 'Pill' },
  { name: 'moon.stars.fill', label: 'Night' },
  { name: 'sparkles', label: 'Other' },
];
