import { ALL_AURORA_THEMES, AURORA_THEMES, PUBLIC_AURORA_THEMES } from '../../src/theme/auroras';
import { COLORS } from '../../src/theme/tokens';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('aurora theme WCAG contrast', () => {
  it('exposes 4 public themes and 1 secret phosphor theme', () => {
    expect(PUBLIC_AURORA_THEMES).toHaveLength(4);
    expect(ALL_AURORA_THEMES).toHaveLength(5);
    expect(AURORA_THEMES.phosphor.secret).toBe(true);
  });

  it('meets WCAG AA (>= 4.5:1) contrast for all accent text on OLED #000000 and #111827', () => {
    for (const theme of ALL_AURORA_THEMES) {
      expect(contrastRatio(theme.accentTextHex, '#000000')).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.accentTextHex, COLORS.cardFillOpaque)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio('#050914', theme.accentHex)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('meets WCAG AA (>= 4.5:1) for primary, secondary, and tertiary text tokens', () => {
    expect(contrastRatio(COLORS.label, COLORS.cardFillOpaque)).toBeGreaterThanOrEqual(12);
    expect(contrastRatio(COLORS.labelSecondary, COLORS.cardFillOpaque)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(COLORS.labelTertiary, COLORS.cardFillOpaque)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(COLORS.labelTertiary, '#000000')).toBeGreaterThanOrEqual(4.5);
  });
});
