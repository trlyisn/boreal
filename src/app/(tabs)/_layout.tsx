import React from 'react';
import { NativeTabs } from 'expo-router/native-tabs';
import { useBoreal } from '@/state/BorealProvider';
import { AURORA_THEMES } from '@/theme/auroras';

export default function TabsLayout() {
  const { settings } = useBoreal();
  const theme = AURORA_THEMES[settings.auroraTheme] ?? AURORA_THEMES.northern;

  return (
    <NativeTabs tintColor={theme.accentHex}>
      <NativeTabs.Trigger
        name="index"
        contentStyle={{ backgroundColor: 'transparent' }}
      >
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="sparkles" md="auto_awesome" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger
        name="mates"
        contentStyle={{ backgroundColor: 'transparent' }}
      >
        <NativeTabs.Trigger.Label>Mates</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2.fill" md="group" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger
        name="stats"
        contentStyle={{ backgroundColor: 'transparent' }}
      >
        <NativeTabs.Trigger.Label>Stats</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.bar.fill" md="bar_chart" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
