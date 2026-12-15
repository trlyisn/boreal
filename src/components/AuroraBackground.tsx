import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useBoreal } from '@/state/BorealProvider';
import { AURORA_THEMES } from '@/theme/auroras';

const AURORA_SKSL = `
uniform float2 u_resolution;
uniform float u_time;
uniform float3 u_base;
uniform float3 u_c1;
uniform float3 u_c2;
uniform float3 u_c3;
uniform float u_bloom;
uniform float3 u_bloomColor;

float hash(float2 p) {
  return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453123);
}

float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + float2(0.0, 0.0)), hash(i + float2(1.0, 0.0)), u.x),
    mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(float2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + float2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float curtain(float2 uv, float t, float offset, float freq, float height, float width) {
  float wave = sin(uv.x * freq + t * 0.42 + offset) * 0.14
             + sin(uv.x * (freq * 1.7) - t * 0.27 + offset * 2.1) * 0.07;
  float warp = fbm(float2(uv.x * 2.6 + t * 0.08 + offset, uv.y * 1.4 - t * 0.04)) * 0.26;
  float dist = uv.y - (height + wave + warp - 0.12);
  float band = exp(-(dist * dist) / width);
  // Subtle vertical aurora shimmer rays
  float rays = 0.65 + 0.35 * noise(float2(uv.x * 16.0 + offset * 4.0 + t * 0.12, uv.y * 1.1));
  return band * rays;
}

half4 main(float2 fragCoord) {
  float2 uv = fragCoord / max(u_resolution, float2(1.0, 1.0));
  float t = u_time;

  // Deep sky base with subtle vertical twilight falloff
  float3 col = u_base + float3(0.015, 0.022, 0.048) * (1.0 - uv.y);

  // Three drifting aurora ribbons at different depths
  float r1 = curtain(uv, t, 0.0, 3.1, 0.28, 0.045);
  float r2 = curtain(uv, t * 0.85, 2.3, 4.2, 0.46, 0.068);
  float r3 = curtain(uv, t * 1.1, 4.7, 2.4, 0.72, 0.095);

  // Glow ribbons gently behind floating Liquid Glass controls
  col += u_c1 * r1 * 0.62;
  col += u_c2 * r2 * 0.50;
  col += u_c3 * r3 * 0.42;

  // Soft zenith vignette so top header stays rich & legible
  float topGlow = smoothstep(0.55, 0.0, length((uv - float2(0.5, 0.14)) * float2(1.1, 1.6)));
  col += mix(u_c1, u_c2, 0.5) * topGlow * 0.11;

  // Subtle ambient tap bloom on +1
  float2 center = float2(0.5, 0.44);
  float d = length((uv - center) * float2(1.0, 1.45));
  float ring = exp(-pow((d - u_bloom * 0.58) / 0.22, 2.0)) * (1.0 - u_bloom) * u_bloom * 2.8;
  float wash = exp(-d * 3.0) * (1.0 - u_bloom) * u_bloom * 1.9;
  col += u_bloomColor * (ring * 0.30 + wash * 0.32);

  // Micro-dither to eliminate 8-bit gradient banding on OLED displays
  float grain = (hash(fragCoord) - 0.5) * 0.008;
  col = clamp(col + grain, 0.0, 1.0);

  return half4(col, 1.0);
}
`;

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.18, 0.89, 0.65];
  return [
    parseInt(clean.slice(0, 2), 16) / 255,
    parseInt(clean.slice(2, 4), 16) / 255,
    parseInt(clean.slice(4, 6), 16) / 255,
  ];
}

export function AuroraBackground() {
  const { settings, bloomEvent, reduceMotion } = useBoreal();
  const { width, height } = useWindowDimensions();
  const theme = AURORA_THEMES[settings.auroraTheme] ?? AURORA_THEMES.northern;

  const effect = useMemo(() => {
    try {
      return Skia.RuntimeEffect.Make(AURORA_SKSL);
    } catch {
      return null;
    }
  }, []);

  const time = useSharedValue(12.0);
  const bloom = useSharedValue(0.0);
  const bloomRgb = useMemo(() => hexToRgb01(bloomEvent.color), [bloomEvent.color]);

  // Smooth 60fps drift driven on the UI thread — pauses cleanly when Reduce Motion is enabled
  useFrameCallback((frameInfo) => {
    const dt = Math.min(frameInfo.timeSincePreviousFrame ?? 16, 50) / 1000;
    time.value += dt;
  }, !reduceMotion);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(time);
      time.value = 12.0;
    }
  }, [reduceMotion, time]);

  // Subtle radial bloom pulse on +1 tap
  useEffect(() => {
    if (bloomEvent.seq === 0 || reduceMotion) return;
    bloom.value = 0.01;
    bloom.value = withSequence(
      withTiming(1.0, { duration: 780, easing: Easing.out(Easing.cubic) }),
      withTiming(0.0, { duration: 1 })
    );
  }, [bloom, bloomEvent.seq, reduceMotion]);

  const uniforms = useDerivedValue(() => ({
    u_resolution: [Math.max(1, width), Math.max(1, height)],
    u_time: time.value,
    u_base: theme.baseRgb,
    u_c1: theme.ribbon1Rgb,
    u_c2: theme.ribbon2Rgb,
    u_c3: theme.ribbon3Rgb,
    u_bloom: bloom.value,
    u_bloomColor: bloomRgb,
  }), [width, height, theme, bloomRgb]);

  if (!effect) {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <LinearGradient
          colors={[theme.baseHex, '#0A1628', theme.ribbon3Hex + '55', theme.baseHex]}
          locations={[0, 0.35, 0.65, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Fill>
          <Shader source={effect} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </View>
  );
}
