import type { AuroraThemeId } from '@/domain/types';

export interface AuroraTheme {
  id: AuroraThemeId;
  name: string;
  subtitle: string;
  secret?: boolean;
  baseHex: string;
  ribbon1Hex: string;
  ribbon2Hex: string;
  ribbon3Hex: string;
  accentHex: string;
  /** WCAG AA (>= 4.5:1) accent text color on pure OLED #000000 and #111827 cards */
  accentTextHex: string;
  surfaceTint: string;
  borderTint: string;
  glowHex: string;
}

export const AURORA_THEMES: Record<AuroraThemeId, AuroraTheme> = {
  northern: {
    id: 'northern',
    name: 'Northern Lights',
    subtitle: 'Emerald, cyan & violet',
    baseHex: '#000000',
    ribbon1Hex: '#2DE2A6',
    ribbon2Hex: '#29C7E8',
    ribbon3Hex: '#7B5CFF',
    accentHex: '#2DE2A6',
    accentTextHex: '#5BF0BE',
    surfaceTint: 'rgba(45, 226, 166, 0.14)',
    borderTint: 'rgba(45, 226, 166, 0.34)',
    glowHex: 'rgba(45, 226, 166, 0.32)',
  },
  velvet: {
    id: 'velvet',
    name: 'Midnight Velvet',
    subtitle: 'Magenta, indigo & teal',
    baseHex: '#05050A',
    ribbon1Hex: '#E040FB',
    ribbon2Hex: '#5E60CE',
    ribbon3Hex: '#2EC4B6',
    accentHex: '#C77DFF',
    accentTextHex: '#D8A3FF',
    surfaceTint: 'rgba(199, 125, 255, 0.14)',
    borderTint: 'rgba(199, 125, 255, 0.36)',
    glowHex: 'rgba(224, 64, 251, 0.30)',
  },
  dusk: {
    id: 'dusk',
    name: 'Warm Dusk',
    subtitle: 'Amber, rose & twilight',
    baseHex: '#050408',
    ribbon1Hex: '#FF9E44',
    ribbon2Hex: '#FF4D8D',
    ribbon3Hex: '#7C4DFF',
    accentHex: '#FF9E44',
    accentTextHex: '#FFB56E',
    surfaceTint: 'rgba(255, 158, 68, 0.14)',
    borderTint: 'rgba(255, 158, 68, 0.35)',
    glowHex: 'rgba(255, 158, 68, 0.30)',
  },
  arctic: {
    id: 'arctic',
    name: 'Arctic Ice',
    subtitle: 'Cobalt, glacier & mint',
    baseHex: '#000308',
    ribbon1Hex: '#3A86FF',
    ribbon2Hex: '#72EFDD',
    ribbon3Hex: '#80FFDB',
    accentHex: '#72EFDD',
    accentTextHex: '#92F6E8',
    surfaceTint: 'rgba(114, 239, 221, 0.14)',
    borderTint: 'rgba(114, 239, 221, 0.34)',
    glowHex: 'rgba(58, 134, 255, 0.32)',
  },
  phosphor: {
    id: 'phosphor',
    name: 'Phosphor',
    subtitle: 'Classic CRT emerald',
    secret: true,
    baseHex: '#000000',
    ribbon1Hex: '#39FF88',
    ribbon2Hex: '#00E5A3',
    ribbon3Hex: '#14B8A6',
    accentHex: '#39FF88',
    accentTextHex: '#66FFA3',
    surfaceTint: 'rgba(57, 255, 136, 0.14)',
    borderTint: 'rgba(57, 255, 136, 0.38)',
    glowHex: 'rgba(57, 255, 136, 0.34)',
  },
};

export const PUBLIC_AURORA_THEMES: AuroraTheme[] = [
  AURORA_THEMES.northern,
  AURORA_THEMES.velvet,
  AURORA_THEMES.dusk,
  AURORA_THEMES.arctic,
];

export const ALL_AURORA_THEMES: AuroraTheme[] = [
  ...PUBLIC_AURORA_THEMES,
  AURORA_THEMES.phosphor,
];
