import ExpoModulesCore
import Foundation
#if canImport(WidgetKit)
import WidgetKit
#endif

public class BorealWidgetBridgeModule: Module {
  private static let fallbackGroupID = "group.com.boreal.app"
  private static let snapshotKey = "boreal_widget_snapshot_v1"
  private static let pendingLogsKey = "boreal_pending_logs_v1"

  public func definition() -> ModuleDefinition {
    Name("BorealWidgetBridge")

    Function("getActiveAppGroup") { () -> String? in
      return Self.resolveActiveGroupID()
    }

    Function("saveWidgetSnapshot") { (json: String) -> Bool in
      guard let groupID = Self.resolveActiveGroupID(),
            let defaults = UserDefaults(suiteName: groupID) else {
        return false
      }
      defaults.set(json, forKey: Self.snapshotKey)
      defaults.synchronize()

      #if canImport(WidgetKit)
      if #available(iOS 14.0, *) {
        WidgetCenter.shared.reloadAllTimelines()
      }
      #endif
      return true
    }

    Function("drainPendingWidgetLogs") { () -> String in
      guard let groupID = Self.resolveActiveGroupID(),
            let defaults = UserDefaults(suiteName: groupID) else {
        return "[]"
      }
      let raw = defaults.string(forKey: Self.pendingLogsKey) ?? "[]"
      defaults.removeObject(forKey: Self.pendingLogsKey)
      defaults.synchronize()
      return raw
    }
  }

  /// Dynamically probes `group.<runtimeMainBundleId>` first so FlareStore PPQ
  /// bundle ID rewrites keep working, then falls back to `group.com.boreal.app`.
  private static func resolveActiveGroupID() -> String? {
    var candidates: [String] = []
    if let bundleID = Bundle.main.bundleIdentifier, !bundleID.isEmpty {
      candidates.append("group.\(bundleID)")
    }
    if !candidates.contains(fallbackGroupID) {
      candidates.append(fallbackGroupID)
    }

    for groupID in candidates {
      if FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: groupID) != nil {
        return groupID
      }
    }
    return nil
  }
}
