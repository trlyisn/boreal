import React, { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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
      <Svg width={chartWidth} height={height}>
        <Defs>
          <LinearGradient id="borealBarGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={accent1} stopOpacity={1} />
            <Stop offset="100%" stopColor={accent2} stopOpacity={0.78} />
          </LinearGradient>
        </Defs>

        {buckets.map((bucket, idx) => {
          const x = idx * (barWidth + gap);
          const ratio = bucket.total / maxVal;
          const barHeight = bucket.total === 0 ? 4 : Math.max(10, ratio * (height - 8));
          const y = height - barHeight;
          const radius = Math.min(8, barWidth / 2);

          return (
            <Rect
              key={bucket.key}
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              rx={radius}
              ry={radius}
              fill={bucket.total === 0 ? 'rgba(255,255,255,0.10)' : 'url(#borealBarGrad)'}
            />
          );
        })}
      </Svg>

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
