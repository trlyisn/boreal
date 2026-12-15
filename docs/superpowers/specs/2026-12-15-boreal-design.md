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

## Visual Direction (OLED Aurora + Native Liquid Glass)

- **Content layer:** Pure OLED `#000000` / deep obsidian `#05050A` canvas with oversized drifting `react-native-svg` RadialGradient orbs animated via Reanimated 4 loops + subtle tap bloom. Four public palettes + secret **Phosphor** CRT emerald theme (7-tap **Version** easter egg in Settings):
  - `northern` — Northern Lights (`#000000`, `#2DE2A6`, `#29C7E8`, `#7B5CFF`)
  - `velvet` — Midnight Velvet (`#05050A`, `#E040FB`, `#5E60CE`, `#2EC4B6`)
  - `dusk` — Warm Dusk (`#050408`, `#FF9E44`, `#FF4D8D`, `#7C4DFF`)
  - `arctic` — Arctic Ice (`#000308`, `#3A86FF`, `#72EFDD`, `#80FFDB`)
  - `phosphor` — Phosphor (secret) (`#000000`, `#39FF88`, `#00E5A3`, `#14B8A6`)
- **Cards & contrast:** Dark translucent material surfaces (`rgba(13, 19, 34, 0.78)`, opaque `#111827` under Reduce Transparency) with theme-tinted borders and WCAG AA (>= 4.5:1) verified accent/label contrast (`__tests__/theme/auroras.test.ts`), plus `tabular-nums` on counts and prices.
- **Functional layer:** Native iOS 27 Liquid Glass via Expo Router `NativeTabs` (`Today`, `Mates`, `Stats`) and `GlassSurface` (`expo-glass-effect` on iOS 26/27, `expo-blur` `systemUltraThinMaterialDark` fallback on older iOS, opaque under Reduce Transparency). Never glass-on-glass; never `opacity: 0` on `GlassView` or its ancestors.
- **Accessibility & boot:** Zero-flash `#000000` cold-boot cover until DB hydration finishes, `useReduceMotion` / `useReduceTransparency` hooks, portrait + landscape modal support, `<GestureHandlerRootView>` inside every `<Modal>`, minimum 44x44 pt targets.
- **Settings UX:** Calm summary-row layout opening a single non-stacking drill-down modal sheet (`activeSheet: { kind, session }`).
- **Icon:** 1024x1024 unmasked square icon — deep midnight `#050914` canvas with two centered overlapping emerald-cyan and violet aurora ribbons.

## Architecture

### Tech Stack
- Expo SDK 58 (`expo@~58.1.3`), React `19.3.0`, React Native `0.88.2`, TypeScript strict mode
- Expo Router (`src/app/` strictly for routes, `expo-router/native-tabs`)
- `expo-glass-effect`, `expo-blur`, `react-native-svg`, `react-native-reanimated`, `react-native-worklets`, `expo-font`
- `expo-sqlite` with versioned `PRAGMA user_version` migrations and injectable `SqlExecutor` for fast Windows unit tests
- `@bacons/apple-targets@5.0.0` for `targets/widget/` SwiftUI WidgetKit extension
- Local Expo Module `modules/boreal-widget-bridge/` for dynamic App Group sync & `WidgetCenter` reloads
- Jest 30 (`jest-expo`) + ESLint (`eslint-config-expo/flat`) + `expo-doctor` for local verification on Windows

### Domain & Data Model
- **Starter trackers:** Beer (`mug.fill`, `#2DE2A6`), Shots (`wineglass.fill`, `#FF9E44`), Snus (`capsule.fill`, `#29C7E8`), Vape (`cloud.fill`, `#9D7BFF`) — all pinned by default, fully editable/archivable, plus unlimited custom trackers.
- **Mates / Table tab:** Named night-out sessions with currency, customizable drink menu (prices in integer minor units/cents), saved regulars roster, per-mate `lastMenuItemId` for 1-tap usual repeat, tip selector (`0% / 10% / 15%`), `Paid` toggle, and table history. Logging a drink for `"Me"` atomically inserts a linked `log_entries` row (`source = 'mates'`); undoing removes both atomically.
- **Backup & Restore:** Schema-versioned JSON (`schemaVersion: 1`) exported via iOS Share Sheet and imported via Document Picker with strict validation before atomic replacement.

### FlareStore PPQ Widget Resilience
- Both `BorealWidgetBridgeModule.swift` and `targets/widget/SharedStore.swift` dynamically probe `group.<runtimeMainBundleId>` first (deriving parent bundle ID by stripping `.widget`) before falling back to `group.com.boreal.app`.
- When App Group container resolves: interactive `QuickLogTrackerIntent` (`AppIntent`) writes UUID-keyed pending events to shared `UserDefaults`, updates widget snapshot counts immediately (respecting `rolloverHour`), evaluates buddy nudge, and refreshes timelines; Boreal atomically drains & deduplicates queued taps on launch and foreground.
- When App Group container is `nil` (stripped by cert): widget buttons automatically render `Link(destination: boreal://quick-log/<id>)` deep links so tapping still logs cleanly inside Boreal. Settings displays live App Group status.

### Versioning & CI/CD (Slate Pattern)
- **Milestone-scoped versioning:** `scripts/resolve-milestone-patch.js` walks `git log --format=%H -- package.json` newest -> oldest to count commits since the oldest contiguous commit matching `package.json`'s `major.minor`. `CFBundleShortVersionString` uses `APP_VERSION` override or `${major}.${minor}.${Math.max(basePatch, MILESTONE_PATCH)}`; `CFBundleVersion` (`ios.buildNumber`) uses CI `BUILD_NUMBER` (`github.run_number`) strictly.
- `.github/workflows/build-ios-ipa.yml` (`macos-latest`, `workflow_dispatch` + `v*` tags, `fetch-depth: 0`): runs `npm ci`, `typecheck`, `lint`, `test`, resolves milestone version, runs `expo prebuild --platform ios --clean --no-install` + `scripts/verify-ios-prebuild.js`, caches CocoaPods, runs unsigned Release `xcodebuild` (`CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" CODE_SIGN_ENTITLEMENTS=""`), verifies `Boreal.app/Boreal` + `main.jsbundle` + widget versions, uploads the unsigned `.ipa`, and publishes a GitHub Release on `v*` tags.
