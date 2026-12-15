import type { AuroraThemeId } from '@/domain/types';

export interface AuroraTheme {
  id: AuroraThemeId;
  name: string;
  subtitle: string;
  baseHex: string;
  ribbon1Hex: string;
  ribbon2Hex: string;
  ribbon3Hex: string;
  baseRgb: [number, number, number];
  ribbon1Rgb: [number, number, number];
  ribbon2Rgb: [number, number, number];
  ribbon3Rgb: [number, number, number];
  accentHex: string;
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

export const AURORA_THEMES: Record<AuroraThemeId, AuroraTheme> = {
  northern: {
    id: 'northern',
    name: 'Northern Lights',
    subtitle: 'Emerald, cyan & violet',
    baseHex: '#050914',
    ribbon1Hex: '#2DE2A6',
    ribbon2Hex: '#29C7E8',
    ribbon3Hex: '#7B5CFF',
    baseRgb: hexToRgb01('#050914'),
    ribbon1Rgb: hexToRgb01('#2DE2A6'),
    ribbon2Rgb: hexToRgb01('#29C7E8'),
    ribbon3Rgb: hexToRgb01('#7B5CFF'),
    accentHex: '#2DE2A6',
  },
  velvet: {
    id: 'velvet',
    name: 'Midnight Velvet',
    subtitle: 'Magenta, indigo & teal',
    baseHex: '#080614',
    ribbon1Hex: '#E040FB',
    ribbon2Hex: '#5E60CE',
    ribbon3Hex: '#2EC4B6',
    baseRgb: hexToRgb01('#080614'),
    ribbon1Rgb: hexToRgb01('#E040FB'),
    ribbon2Rgb: hexToRgb01('#5E60CE'),
    ribbon3Rgb: hexToRgb01('#2EC4B6'),
    accentHex: '#C77DFF',
  },
  dusk: {
    id: 'dusk',
    name: 'Warm Dusk',
    subtitle: 'Amber, rose & twilight',
    baseHex: '#120810',
    ribbon1Hex: '#FF9E44',
    ribbon2Hex: '#FF4D8D',
    ribbon3Hex: '#7C4DFF',
    baseRgb: hexToRgb01('#120810'),
    ribbon1Rgb: hexToRgb01('#FF9E44'),
    ribbon2Rgb: hexToRgb01('#FF4D8D'),
    ribbon3Rgb: hexToRgb01('#7C4DFF'),
    accentHex: '#FF9E44',
  },
  arctic: {
    id: 'arctic',
    name: 'Arctic Ice',
    subtitle: 'Cobalt, glacier & mint',
    baseHex: '#040B16',
    ribbon1Hex: '#3A86FF',
    ribbon2Hex: '#72EFDD',
    ribbon3Hex: '#80FFDB',
    baseRgb: hexToRgb01('#040B16'),
    ribbon1Rgb: hexToRgb01('#3A86FF'),
    ribbon2Rgb: hexToRgb01('#72EFDD'),
    ribbon3Rgb: hexToRgb01('#80FFDB'),
    accentHex: '#72EFDD',
  },
};

export const AURORA_THEME_LIST: AuroraTheme[] = [
  AURORA_THEMES.northern,
  AURORA_THEMES.velvet,
  AURORA_THEMES.dusk,
  AURORA_THEMES.arctic,
];
