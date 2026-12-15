import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuroraBackground } from '@/components/AuroraBackground';
import { BorealProvider, useBoreal } from '@/state/BorealProvider';
import { COLORS } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});

function BorealShell() {
  const { ready } = useBoreal();

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <AuroraBackground />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: 'transparent' },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="settings"
          options={{
            presentation: 'modal',
            sheetGrabberVisible: true,
            contentStyle: { backgroundColor: COLORS.sheetBg },
          }}
        />
        <Stack.Screen
          name="tracker-editor"
          options={{
            presentation: 'modal',
            sheetGrabberVisible: true,
            contentStyle: { backgroundColor: COLORS.sheetBg },
          }}
        />
      </Stack>

      {!ready && <View style={styles.bootCover} pointerEvents="auto" />}
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <BorealProvider>
          <BorealShell />
        </BorealProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  bootCover: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
    zIndex: 10002,
  },
});
