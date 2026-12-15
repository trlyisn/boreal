import React, { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Canvas, LinearGradient, RoundedRect, vec } from '@shopify/react-native-skia';
import type { DailyBucket } from '@/domain/stats';
import { COLORS, SPACING } from '@/theme/tokens';

interface AuroraBarChartProps {
  buckets: DailyBucket[];
  accent1: string;
  accent2: string;
  height?: number;
}

export function AuroraBarChart({
  buckets,
  accent1,
  accent2,
  height = 148,
}: AuroraBarChartProps) {
  const [chartWidth, setChartWidth] = useState(296);

  const onLayout = (event: LayoutChangeEvent) => {
    const w = Math.floor(event.nativeEvent.layout.width);
    if (w > 40 && Math.abs(w - chartWidth) > 1) {
      setChartWidth(w);
    }
  };

  const maxVal = Math.max(1, ...buckets.map((b) => b.total));
  const count = Math.max(1, buckets.length);
  const gap = count > 14 ? 2 : 8;
  const barWidth = Math.max(3, (chartWidth - gap * (count - 1)) / count);
  const showEveryNthLabel = count > 14 ? 5 : 1;

  return (
    <View
      style={styles.wrap}
      onLayout={onLayout}
      accessibilityLabel={`Activity chart, peak ${maxVal}`}
    >
      <Canvas style={[styles.canvas, { height }]}>
        {buckets.map((bucket, idx) => {
          const x = idx * (barWidth + gap);
          const ratio = bucket.total / maxVal;
          const barHeight = bucket.total === 0 ? 4 : Math.max(10, ratio * (height - 8));
          const y = height - barHeight;
          const radius = Math.min(8, barWidth / 2);

          return (
            <RoundedRect
              key={bucket.key}
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              r={radius}
            >
              {bucket.total === 0 ? (
                <LinearGradient
                  start={vec(0, y)}
                  end={vec(0, height)}
                  colors={['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.06)']}
                />
              ) : (
                <LinearGradient
                  start={vec(0, y)}
                  end={vec(0, height)}
                  colors={[accent1, accent2]}
                />
              )}
            </RoundedRect>
          );
        })}
      </Canvas>

      <View style={styles.labelsRow}>
        {buckets.map((bucket, idx) => {
          const show =
            idx === 0 || idx === buckets.length - 1 || idx % showEveryNthLabel === 0;
          return (
            <Text key={bucket.key} style={styles.axisLabel} numberOfLines={1}>
              {show ? bucket.label : ''}
            </Text>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: SPACING.sm,
  },
  canvas: {
    width: '100%',
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  axisLabel: {
    flex: 1,
    color: COLORS.labelTertiary,
    fontSize: 11,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
