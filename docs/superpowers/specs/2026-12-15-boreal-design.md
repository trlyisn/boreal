# Boreal — Design Specification

- **Date:** 2026-12-15
- **App Name:** Boreal (`com.boreal.app`, URL scheme `boreal://`)
- **Platform:** iOS (target `18.0`, compiled on Xcode 26/27 SDK for native iOS 27 Liquid Glass)
- **Distribution:** Windows dev -> GitHub Actions unsigned `.ipa` -> FlareStore sideload (PPQ-resilient, no JIT, no push notifications)

## Intent & Principles

Boreal is a 100% private, offline, zero-guilt personal substance & habit logbook paired with a night-out **Mates** bill-splitter. No accounts, no analytics, no telemetry, no scolding streaks or warning-red shame indicators.

- **Optional soft pace nudges:** Users can optionally set daily or weekly soft caps per tracker. Crossing a cap surfaces a chill, editable friend-style line (e.g. *"yo maybe u good for now"*) on Today and the Home Screen widget without ever blocking logging.
- **1am ergonomics:** One tap = `+1` (minimum 44x44 pt hit targets), light haptic feedback, soft aurora tap bloom, and a floating 5-second Undo pill.
- **Night-owl rollover:** Effective day rolls over at **4:00 AM** by default (configurable `00:00`–`11:00` in Settings), so beers logged at 1:30am belong to tonight's session in both the app and widget.

## Visual Direction (Aurora + Native Liquid Glass)

- **Content layer:** Full-bleed edge-to-edge 60fps Skia SkSL aurora borealis shader running behind everything. Four switchable dark-canvas palettes:
  - `northern` — Northern Lights (`#050914`, `#2DE2A6`, `#29C7E8`, `#7B5CFF`)
  - `velvet` — Midnight Velvet (`#080614`, `#E040FB`, `#5E60CE`, `#2EC4B6`)
  - `dusk` — Warm Dusk (`#120810`, `#FF9E44`, `#FF4D8D`, `#7C4DFF`)
  - `arctic` — Arctic Ice (`#040B16`, `#3A86FF`, `#72EFDD`, `#80FFDB`)
- **Cards & contrast:** Dark translucent material surfaces (`rgba(14, 20, 34, 0.74)`, opaque `#111827` under Reduce Transparency) with `#F4F7FC` primary text (>12:1 contrast) and `tabular-nums` on counts and prices.
- **Functional layer:** Native iOS 27 Liquid Glass via Expo Router `NativeTabs` (`Today`, `Mates`, `Stats`) and `expo-glass-effect` (`GlassView` / `GlassContainer`) strictly on floating toolbar controls, segmented controls, and the Undo pill. Never glass-on-glass; never `opacity: 0` on `GlassView` or its ancestors.
- **Accessibility:** Respects Reduce Motion (freezes aurora drift), Reduce Transparency (opaque card/bar fallbacks), VoiceOver labels, and minimum 44x44 pt targets.
- **Icon:** 1024x1024 unmasked square icon — deep midnight `#050914` canvas with two centered overlapping emerald-cyan and violet aurora ribbons.

## Architecture

### Tech Stack
- Expo SDK 58 (`expo@~58.1.3`), React Native, TypeScript strict mode
- Expo Router (`expo-router/native-tabs`)
- `expo-glass-effect`, `@shopify/react-native-skia`, `react-native-reanimated`, `react-native-worklets`
- `expo-sqlite` with versioned `PRAGMA user_version` migrations and injectable `SqlExecutor` for fast Windows unit tests
- `@bacons/apple-targets@5.0.0` for `targets/widget/` SwiftUI WidgetKit extension
- Local Expo Module `modules/boreal-widget-bridge/` for dynamic App Group sync & `WidgetCenter` reloads
- Jest (`jest-expo`) for local unit tests on Windows and Ubuntu CI

### Domain & Data Model
- **Starter trackers:** Beer (`mug.fill`, `#2DE2A6`), Shots (`wineglass.fill`, `#FF9E44`), Snus (`capsule.fill`, `#29C7E8`), Vape (`cloud.fill`, `#9D7BFF`) — all pinned by default, fully editable/archivable, plus unlimited custom trackers.
- **Mates / Table tab:** Named night-out sessions with currency, customizable drink menu (prices in integer minor units/cents), saved regulars roster, per-mate `lastMenuItemId` for 1-tap usual repeat, tip selector (`0% / 10% / 15%`), `Paid` toggle, and table history. Logging a drink for `"Me"` atomically inserts a linked `log_entries` row (`source = 'mates'`); undoing removes both atomically.
- **Backup & Restore:** Schema-versioned JSON (`schemaVersion: 1`) exported via iOS Share Sheet and imported via Document Picker with strict validation before atomic replacement.

### FlareStore PPQ Widget Resilience
- Both `BorealWidgetBridgeModule.swift` and `targets/widget/SharedStore.swift` dynamically probe `group.<runtimeMainBundleId>` first (deriving parent bundle ID by stripping `.widget`) before falling back to `group.com.boreal.app`.
- When App Group container resolves: interactive `QuickLogTrackerIntent` (`AppIntent`) writes UUID-keyed pending events to shared `UserDefaults`, updates widget snapshot counts immediately (respecting `rolloverHour`), evaluates buddy nudge, and refreshes timelines; Boreal atomically drains & deduplicates queued taps on launch and foreground.
- When App Group container is `nil` (stripped by cert): widget buttons automatically render `Link(destination: boreal://quick-log/<id>)` deep links so tapping still logs cleanly inside Boreal. Settings displays live App Group status.

### Versioning & CI/CD
- `package.json` `version` is the single source of truth, propagated to both main app and widget extension (`CFBundleShortVersionString`) alongside monotonic `BOREAL_BUILD_NUMBER` (`CFBundleVersion`).
- `.github/workflows/ci.yml` (`ubuntu-latest`): cached `npm ci`, `typecheck`, `test:coverage`, `expo prebuild --platform ios --clean --no-install`, `scripts/verify-ios-prebuild.mjs`.
- `.github/workflows/build-ipa.yml` (`v*` tags + manual `workflow_dispatch` `dev | patch | minor | major`): runs Linux verify gate first, then `macos-26` with npm + CocoaPods + DerivedData caching, unsigned `xcodebuild archive`, verifies `Boreal.app` + `PlugIns/BorealWidget.appex` + version parity inside the `.ipa`, uploads artifact, and attaches to a GitHub Release on release builds.
