import AppIntents
import Foundation
import WidgetKit

struct QuickLogTrackerIntent: AppIntent {
  static var title: LocalizedStringResource = "Quick Log Tracker"
  static var description = IntentDescription("Logs +1 for a Boreal tracker right from the Home Screen.")
  static var openAppWhenRun: Bool = false

  @Parameter(title: "Tracker ID")
  var trackerId: String

  init() {
    self.trackerId = ""
  }

  init(trackerId: String) {
    self.trackerId = trackerId
  }

  func perform() async throws -> some IntentResult {
    SharedStore.logIncrement(trackerId: trackerId)
    WidgetCenter.shared.reloadAllTimelines()
    return .result()
  }
}
