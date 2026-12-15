import { requireOptionalNativeModule } from 'expo-modules-core';

interface BorealWidgetBridgeNative {
  getActiveAppGroup(): string | null;
  saveWidgetSnapshot(json: string): boolean;
  drainPendingWidgetLogs(): string;
}

const nativeBridge =
  requireOptionalNativeModule<BorealWidgetBridgeNative>('BorealWidgetBridge');

export function getActiveAppGroup(): string | null {
  try {
    return nativeBridge?.getActiveAppGroup() ?? null;
  } catch {
    return null;
  }
}

export function saveWidgetSnapshot(json: string): boolean {
  try {
    return nativeBridge?.saveWidgetSnapshot(json) ?? false;
  } catch {
    return false;
  }
}

export function drainPendingWidgetLogsRaw(): string {
  try {
    return nativeBridge?.drainPendingWidgetLogs() ?? '[]';
  } catch {
    return '[]';
  }
}

export function isBridgeLoaded(): boolean {
  return nativeBridge !== null;
}
