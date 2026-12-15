import AppIntents
import SwiftUI
import WidgetKit

struct BorealEntry: TimelineEntry {
  let date: Date
  let snapshot: WidgetSnapshot
  let supportsInteractiveLog: Bool
}

struct BorealProvider: TimelineProvider {
  func placeholder(in context: Context) -> BorealEntry {
    BorealEntry(
      date: Date(),
      snapshot: SharedStore.placeholderSnapshot(),
      supportsInteractiveLog: true
    )
  }

  func getSnapshot(in context: Context, completion: @escaping (BorealEntry) -> Void) {
    let now = Date()
    let hasGroup = SharedStore.resolveGroupID() != nil
    completion(
      BorealEntry(
        date: now,
        snapshot: context.isPreview ? SharedStore.placeholderSnapshot(now: now) : SharedStore.loadSnapshot(now: now),
        supportsInteractiveLog: hasGroup
      )
    )
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<BorealEntry>) -> Void) {
    let now = Date()
    let snapshot = SharedStore.loadSnapshot(now: now)
    let hasGroup = SharedStore.resolveGroupID() != nil
    let entry = BorealEntry(
      date: now,
      snapshot: snapshot,
      supportsInteractiveLog: hasGroup
    )
    let nextRefresh = SharedStore.nextRolloverDate(after: now, rolloverHour: snapshot.rolloverHour)
    completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
  }
}

struct BorealWidgetView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.widgetRenderingMode) private var renderingMode
  let entry: BorealEntry

  private var isFullColor: Bool {
    renderingMode == .fullColor
  }

  var body: some View {
    Group {
      switch family {
      case .systemSmall:
        smallLayout
      default:
        mediumLayout
      }
    }
    .containerBackground(for: .widget) {
      if isFullColor {
        auroraBackground
      } else {
        Color.clear
      }
    }
  }

  private var auroraBackground: some View {
    ZStack {
      Color(hex: entry.snapshot.palette.base)
      LinearGradient(
        colors: [
          Color(hex: entry.snapshot.palette.ribbon1).opacity(0.32),
          Color(hex: entry.snapshot.palette.ribbon2).opacity(0.22),
          Color(hex: entry.snapshot.palette.ribbon3).opacity(0.30),
        ],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
      )
      RadialGradient(
        colors: [
          Color(hex: entry.snapshot.palette.ribbon1).opacity(0.28),
          .clear,
        ],
        center: .topTrailing,
        startRadius: 8,
        endRadius: 180
      )
    }
  }

  private var smallLayout: some View {
    let items = Array(entry.snapshot.trackers.prefix(2))
    return VStack(alignment: .leading, spacing: 8) {
      HStack(alignment: .firstTextBaseline) {
        Text("Tonight")
          .font(.caption.weight(.semibold))
          .foregroundStyle(isFullColor ? Color.white.opacity(0.75) : .secondary)
        Spacer()
        Text("\(entry.snapshot.todayTotal)")
          .font(.title3.weight(.bold))
          .monospacedDigit()
          .contentTransition(.numericText())
          .invalidatableContent()
          .widgetAccentable()
          .foregroundStyle(isFullColor ? .white : .primary)
      }

      if let phrase = entry.snapshot.nudgePhrase {
        Text(phrase)
          .font(.caption2.weight(.medium))
          .lineLimit(1)
          .foregroundStyle(isFullColor ? Color(hex: "#C5D1FF") : .secondary)
      }

      Spacer(minLength: 2)

      VStack(spacing: 6) {
        ForEach(items) { item in
          trackerActionTile(item: item, compact: true)
        }
      }
    }
    .padding(14)
  }

  private var mediumLayout: some View {
    let items = Array(entry.snapshot.trackers.prefix(4))
    let columns = [
      GridItem(.flexible(), spacing: 8),
      GridItem(.flexible(), spacing: 8),
    ]

    return VStack(alignment: .leading, spacing: 10) {
      HStack(spacing: 8) {
        Image(systemName: "sparkles")
          .font(.caption.weight(.semibold))
          .widgetAccentable()
          .foregroundStyle(isFullColor ? Color(hex: entry.snapshot.palette.ribbon1) : .primary)

        Text(entry.snapshot.nudgePhrase ?? "Boreal · Tonight")
          .font(.subheadline.weight(.semibold))
          .lineLimit(1)
          .foregroundStyle(isFullColor ? Color.white.opacity(0.92) : .primary)

        Spacer()

        Text("\(entry.snapshot.todayTotal)")
          .font(.subheadline.weight(.bold))
          .monospacedDigit()
          .contentTransition(.numericText())
          .invalidatableContent()
          .widgetAccentable()
          .foregroundStyle(isFullColor ? Color.white.opacity(0.85) : .secondary)
      }

      LazyVGrid(columns: columns, spacing: 8) {
        ForEach(items) { item in
          trackerActionTile(item: item, compact: false)
        }
      }
    }
    .padding(14)
  }

  @ViewBuilder
  private func trackerActionTile(item: WidgetTrackerItem, compact: Bool) -> some View {
    let tileBody = HStack(spacing: 8) {
      Image(systemName: item.symbol)
        .font(.system(size: compact ? 13 : 15, weight: .semibold))
        .widgetAccentable()
        .foregroundStyle(isFullColor ? Color(hex: item.color) : .primary)

      Text(item.name)
        .font(.system(size: compact ? 13 : 14, weight: .semibold))
        .lineLimit(1)
        .foregroundStyle(isFullColor ? .white : .primary)

      Spacer(minLength: 2)

      Text("\(item.count)")
        .font(.system(size: compact ? 15 : 17, weight: .bold))
        .monospacedDigit()
        .contentTransition(.numericText())
        .invalidatableContent()
        .widgetAccentable()
        .foregroundStyle(isFullColor ? .white : .primary)
    }
    .padding(.horizontal, 10)
    .padding(.vertical, compact ? 8 : 11)
    .frame(maxWidth: .infinity)
    .background {
      if isFullColor {
        ContainerRelativeShape()
          .fill(Color.white.opacity(0.11))
          .overlay(
            ContainerRelativeShape()
              .stroke(Color.white.opacity(0.14), lineWidth: 0.75)
          )
      } else {
        ContainerRelativeShape()
          .fill(Color.primary.opacity(0.08))
      }
    }

    if entry.supportsInteractiveLog {
      Button(intent: QuickLogTrackerIntent(trackerId: item.id)) {
        tileBody
      }
      .buttonStyle(.plain)
    } else if let encoded = item.id.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed),
              let url = URL(string: "boreal://quick-log/\(encoded)") {
      Link(destination: url) {
        tileBody
      }
    } else {
      tileBody
    }
  }
}

struct BorealWidget: Widget {
  let kind: String = "BorealWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: BorealProvider()) { entry in
      BorealWidgetView(entry: entry)
    }
    .configurationDisplayName("Boreal")
    .description("Quick-log your pinned trackers and glance at tonight’s totals.")
    .supportedFamilies([.systemSmall, .systemMedium])
    .contentMarginsDisabled()
  }
}

private extension Color {
  init(hex: String) {
    let cleaned = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
    var value: UInt64 = 0
    Scanner(string: cleaned).scanHexInt64(&value)
    let r = Double((value >> 16) & 0xFF) / 255.0
    let g = Double((value >> 8) & 0xFF) / 255.0
    let b = Double(value & 0xFF) / 255.0
    self.init(red: r, green: g, blue: b)
  }
}
