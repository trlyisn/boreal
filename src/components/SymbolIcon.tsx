import React from 'react';
import { Text } from 'react-native';
import { SymbolView, type SymbolWeight } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';

interface SymbolIconProps {
  name: string;
  size?: number;
  color: string;
  weight?: SymbolWeight;
}

export function SymbolIcon({
  name,
  size = 20,
  color,
  weight = 'semibold',
}: SymbolIconProps) {
  return (
    <SymbolView
      name={name as SFSymbol}
      size={size}
      weight={weight}
      tintColor={color}
      fallback={<Text style={{ color, fontSize: size * 0.8 }}>•</Text>}
    />
  );
}
