# Boreal

A 100% private, offline, zero-guilt personal substance logbook and night-out **Mates** bill-splitter for iOS 27 — built with Expo SDK 58 (`src/app/`), lightweight `react-native-svg` + Reanimated 4 Aurora UI, native Apple Liquid Glass (`expo-glass-effect` + `expo-blur` fallback), and interactive SwiftUI Home Screen widgets.

## Features

- **Zero-guilt Today logbook:** Starter 1-tap trackers (*Beer*, *Shots*, *Snus*, *Vape*) plus unlimited custom trackers with SF Symbols, luminous accent colors, units, and optional soft pace caps.
- **Friendly buddy nudges:** Crossing an optional soft daily/weekly cap gently surfaces an editable chill line (e.g. *"yo maybe u good for now"*) on Today and the Home Screen widget — never locks or scolds.
- **4:00 AM night-owl rollover:** Beers logged at 1:30am stay on tonight's count in both the app and widget (configurable `00:00`–`11:00` in Settings).
- **OLED Aurora + native Liquid Glass UI:** Deep obsidian / `#000000` canvas with oversized drifting `react-native-svg` RadialGradient orbs and Reanimated tap bloom flowing behind `NativeTabs` and `GlassSurface` controls. Includes 4 public themes + secret **Phosphor** theme (7-tap **Version** in Settings). Respects Reduce Motion and Reduce Transparency.
- **Decluttered Settings:** Summary-row layout drilling into single non-stacking modal sheets (`Aurora Theme`, `Day Rollover`, `Default Currency`, `Buddy Nudges`, `Home Screen Widget`, `Backup & Restore`).
- **Mates / Table tab:** Open a pub session, edit drink menu prices, tap `+1` per mate (with 1-tap repeat of their usual), toggle `Paid`, pick `0% / 10% / 15%` tip, browse past nights, and auto-sync your own drinks straight into your personal logbook (atomic undo removes both).
- **Stats:** Day / Week / Month views with aurora-tinted SVG bar charts, per-tracker averages, and an editable entry timeline with notes.
- **Interactive Home Screen Widgets (Small & Medium):** SwiftUI `AppIntent` logging with FlareStore PPQ resilience (`group.<runtimeMainBundleId>` dynamic lookup → `group.com.boreal.app` → automatic `boreal://quick-log/<id>` deep-link fallback).
- **Revoke-proof backup:** One-tap JSON export/import via the iOS Share Sheet and Document Picker. Zero accounts, zero telemetry.

## Local Verification (Windows PowerShell)

```powershell
npm install
npm run typecheck
npm run lint
npm run test:coverage
npx expo-doctor
```

> Note: Expo CLI skips generating `ios/` native files on Windows. Full `npx expo prebuild --platform ios --clean --no-install` + `node scripts/verify-ios-prebuild.js` runs inside `.github/workflows/build-ios-ipa.yml` on `macos-latest`.

## Milestone-Scoped Versioning & Unsigned IPA Builds

Follows the Slate versioning convention:
- `CFBundleShortVersionString` = `APP_VERSION` override, else `${major}.${minor}.${Math.max(basePatch, MILESTONE_PATCH)}` (auto-computed from git history via `scripts/resolve-milestone-patch.js`), else `package.json` version.
- `CFBundleVersion` (`ios.buildNumber`) = strictly `BUILD_NUMBER` (`github.run_number`) — never spliced into the marketing version patch digit.
- Trigger builds via GitHub → Actions → **Build Unsigned iOS IPA** (`workflow_dispatch`, optional `app_version` override) or by pushing a `v*` tag to also publish a GitHub Release.

## FlareStore Sideloading Notes

1. Download the unsigned `.ipa` from workflow Artifacts or GitHub Releases.
2. Sign and install via FlareStore (no JIT or push notifications required).
3. Open **Boreal → Settings → Home Screen Widget** to verify your cert's App Group status:
   - **Green dot (`Live App Group active: group.<id>`):** Interactive `+1` widget taps log silently in the background and sync into Boreal on next open.
   - **Amber dot (`Deep-link fallback mode`):** App Groups were stripped by the signing profile, so tapping a widget tile automatically launches `boreal://quick-log/<id>` to log immediately inside Boreal.
4. Keep an occasional JSON backup (**Settings → Backup & Restore → Export JSON Backup**) in case a certificate gets revoked.
