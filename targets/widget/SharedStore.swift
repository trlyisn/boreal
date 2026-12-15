import Foundation

struct WidgetPalette: Codable {
  let base: String
  let ribbon1: String
  let ribbon2: String
  let ribbon3: String
}

struct WidgetTrackerItem: Codable, Identifiable {
  let id: String
  let name: String
  let unit: String
  let symbol: String
  let color: String
  var count: Int
  let softDailyCap: Int?
}

struct WidgetSnapshot: Codable {
  let version: Int
  let generatedAt: Double
  var dayKey: String
  let rolloverHour: Int
  var todayTotal: Int
  var nudgePhrase: String?
  let palette: WidgetPalette
  var trackers: [WidgetTrackerItem]
  let buddyPhrases: [String]
}

struct PendingWidgetLog: Codable {
  let id: String
  let trackerId: String
  let timestamp: Double
  let amount: Int
}

enum SharedStore {
  static let fallbackGroupID = "group.com.boreal.app"
  static let snapshotKey = "boreal_widget_snapshot_v1"
  static let pendingLogsKey = "boreal_pending_logs_v1"

  /// Dynamically derives the parent app's bundle identifier by stripping `.widget`
  /// so FlareStore PPQ bundle ID rewrites resolve the matching App Group container.
  static func resolveGroupID() -> String? {
    var candidates: [String] = []

    if let widgetBundleID = Bundle.main.bundleIdentifier, !widgetBundleID.isEmpty {
      let mainBundleID: String
      if widgetBundleID.hasSuffix(".widget") {
        mainBundleID = String(widgetBundleID.dropLast(".widget".count))
      } else {
        mainBundleID = widgetBundleID
      }
      if !mainBundleID.isEmpty {
        candidates.append("group.\(mainBundleID)")
      }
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

  static func effectiveDayKey(for date: Date, rolloverHour: Int) -> String {
    let cutoff = max(0, min(11, rolloverHour))
    let cal = Calendar.current
    let hour = cal.component(.hour, from: date)
    let targetDate = hour < cutoff ? (cal.date(byAdding: .day, value: -1, to: date) ?? date) : date
    let y = cal.component(.year, from: targetDate)
    let m = cal.component(.month, from: targetDate)
    let d = cal.component(.day, from: targetDate)
    return String(format: "%04d-%02d-%02d", y, m, d)
  }

  static func nextRolloverDate(after date: Date, rolloverHour: Int) -> Date {
    let cutoff = max(0, min(11, rolloverHour))
    let cal = Calendar.current
    var components = cal.dateComponents([.year, .month, .day], from: date)
    components.hour = cutoff
    components.minute = 0
    components.second = 5
    let todayCutoff = cal.date(from: components) ?? date
    if date < todayCutoff {
      return todayCutoff
    }
    return cal.date(byAdding: .day, value: 1, to: todayCutoff) ?? date.addingTimeInterval(3600)
  }

  static func loadSnapshot(now: Date = Date()) -> WidgetSnapshot {
    guard let groupID = resolveGroupID(),
          let defaults = UserDefaults(suiteName: groupID),
          let raw = defaults.string(forKey: snapshotKey),
          let data = raw.data(using: .utf8),
          var decoded = try? JSONDecoder().decode(WidgetSnapshot.self, from: data) else {
      return placeholderSnapshot(now: now)
    }

    let currentDayKey = effectiveDayKey(for: now, rolloverHour: decoded.rolloverHour)
    if decoded.dayKey != currentDayKey {
      decoded.dayKey = currentDayKey
      decoded.todayTotal = 0
      decoded.nudgePhrase = nil
      decoded.trackers = decoded.trackers.map { item in
        var copy = item
        copy.count = 0
        return copy
      }
    }
    return decoded
  }

  @discardableResult
  static func logIncrement(trackerId: String, now: Date = Date()) -> WidgetSnapshot? {
    guard let groupID = resolveGroupID(),
          let defaults = UserDefaults(suiteName: groupID) else {
      return nil
    }

    var snapshot = loadSnapshot(now: now)
    guard let index = snapshot.trackers.firstIndex(where: { $0.id == trackerId }) else {
      return nil
    }

    // 1. Append UUID-keyed pending event for idempotent ingestion by the main app
    var pending: [PendingWidgetLog] = []
    if let rawPending = defaults.string(forKey: pendingLogsKey),
       let pendingData = rawPending.data(using: .utf8),
       let existing = try? JSONDecoder().decode([PendingWidgetLog].self, from: pendingData) {
      pending = existing
    }

    let event = PendingWidgetLog(
      id: UUID().uuidString,
      trackerId: trackerId,
      timestamp: now.timeIntervalSince1970 * 1000.0,
      amount: 1
    )
    pending.append(event)

    if let encodedPending = try? JSONEncoder().encode(pending),
       let pendingString = String(data: encodedPending, encoding: .utf8) {
      defaults.set(pendingString, forKey: pendingLogsKey)
    }

    // 2. Update widget snapshot counts immediately
    snapshot.trackers[index].count += 1
    snapshot.todayTotal += 1
    snapshot.dayKey = effectiveDayKey(for: now, rolloverHour: snapshot.rolloverHour)

    // 3. Re-evaluate chill buddy nudge locally if a soft daily cap was reached
    let crossed = snapshot.trackers.filter { item in
      guard let cap = item.softDailyCap, cap > 0 else { return false }
      return item.count >= cap
    }
    if let top = crossed.sorted(by: {
      Double($0.count) / Double($0.softDailyCap ?? 1) >
        Double($1.count) / Double($1.softDailyCap ?? 1)
    }).first {
      let pool = snapshot.buddyPhrases.isEmpty ? ["yo maybe u good for now"] : snapshot.buddyPhrases
      snapshot.nudgePhrase = pool[abs(top.count) % pool.count]
    } else {
      snapshot.nudgePhrase = nil
    }

    if let encodedSnapshot = try? JSONEncoder().encode(snapshot),
       let snapshotString = String(data: encodedSnapshot, encoding: .utf8) {
      defaults.set(snapshotString, forKey: snapshotKey)
    }

    defaults.synchronize()
    return snapshot
  }

  static func placeholderSnapshot(now: Date = Date()) -> WidgetSnapshot {
    WidgetSnapshot(
      version: 1,
      generatedAt: now.timeIntervalSince1970 * 1000.0,
      dayKey: effectiveDayKey(for: now, rolloverHour: 4),
      rolloverHour: 4,
      todayTotal: 0,
      nudgePhrase: nil,
      palette: WidgetPalette(
        base: "#050914",
        ribbon1: "#2DE2A6",
        ribbon2: "#29C7E8",
        ribbon3: "#7B5CFF"
      ),
      trackers: [
        WidgetTrackerItem(
          id: "starter-beer",
          name: "Beer",
          unit: "pint",
          symbol: "mug.fill",
          color: "#2DE2A6",
          count: 0,
          softDailyCap: nil
        ),
        WidgetTrackerItem(
          id: "starter-shots",
          name: "Shots",
          unit: "shot",
          symbol: "wineglass.fill",
          color: "#FF9E44",
          count: 0,
          softDailyCap: nil
        ),
        WidgetTrackerItem(
          id: "starter-snus",
          name: "Snus",
          unit: "pouch",
          symbol: "capsule.fill",
          color: "#29C7E8",
          count: 0,
          softDailyCap: nil
        ),
        WidgetTrackerItem(
          id: "starter-vape",
          name: "Vape",
          unit: "session",
          symbol: "cloud.fill",
          color: "#9D7BFF",
          count: 0,
          softDailyCap: nil
        ),
      ],
      buddyPhrases: ["yo maybe u good for now"]
    )
  }
}
