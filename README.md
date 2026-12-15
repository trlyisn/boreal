# Boreal

A 100% private, offline, zero-guilt personal substance logbook and night-out **Mates** bill-splitter for iOS 27 — built with Expo SDK 58, React Native, Skia Aurora shaders, native Apple Liquid Glass, and interactive SwiftUI Home Screen widgets.

## Features

- **Zero-guilt Today logbook:** Starter 1-tap trackers (*Beer*, *Shots*, *Snus*, *Vape*) plus unlimited custom trackers with SF Symbols, luminous accent colors, units, and optional soft pace caps.
- **Friendly buddy nudges:** Crossing an optional soft daily/weekly cap gently surfaces an editable chill line (e.g. *"yo maybe u good for now"*) on Today and the Home Screen widget — never locks or scolds.
- **4:00 AM night-owl rollover:** Beers logged at 1:30am stay on tonight's count in both the app and widget (configurable `00:00`–`11:00` in Settings).
- **Aurora + native Liquid Glass UI:** 60fps UI-thread Skia SkSL aurora shader with 4 switchable dark themes (*Northern Lights*, *Midnight Velvet*, *Warm Dusk*, *Arctic Ice*) and haptic tap bloom flowing behind native `NativeTabs` and `GlassView` controls. Respects Reduce Motion and Reduce Transparency.
- **Mates / Table tab:** Open a pub session, edit drink menu prices, tap `+1` per mate (with 1-tap repeat of their usual), toggle `Paid`, pick `0% / 10% / 15%` tip, browse past nights, and auto-sync your own drinks straight into your personal logbook (atomic undo removes both).
- **Stats:** Day / Week / Month views with aurora-tinted Skia bar charts, per-tracker averages, and an editable entry timeline with notes.
- **Interactive Home Screen Widgets (Small & Medium):** SwiftUI `AppIntent` logging with FlareStore PPQ resilience (`group.<runtimeMainBundleId>` dynamic lookup -> `group.com.boreal.app` -> automatic `boreal://quick-log/<id>` deep-link fallback).
- **Revoke-proof backup:** One-tap JSON export/import via the iOS Share Sheet and Document Picker. Zero accounts, zero telemetry.

## Local Development & Tests (Windows)

```powershell
npm install
npm run typecheck
npm run test:coverage
```

> Note: Expo CLI skips generating `ios/` native files on Windows. Full `npx expo prebuild --platform ios --clean --no-install` + `node scripts/verify-ios-prebuild.js` verification runs automatically on `ubuntu-latest` in GitHub Actions (and locally on macOS/Linux).

## Versioning & Building Unsigned IPAs on GitHub

`package.json` is the single source of truth for Boreal's SemVer version. `app.config.ts` and `plugins/withWidgetVersionSync.js` propagate both `version` (`CFBundleShortVersionString`) and `BOREAL_BUILD_NUMBER` (`CFBundleVersion`) identically to the main app and `BorealWidget` extension.

- **Dev IPA (manual):** Open GitHub → Actions → **Build Unsigned IPA** → Run workflow → `dev`. Downloads `Boreal-vX.Y.Z-dev.<run>-unsigned.ipa` as an artifact without creating a release tag.
- **Release IPA (from workflow):** Run **Build Unsigned IPA** with `patch`, `minor`, or `major`. CI tests, bumps `package.json`, commits + tags `vX.Y.Z`, builds on `macos-26` (cached npm + CocoaPods + Xcode `DerivedData`), verifies widget binary + version parity, and attaches `Boreal-vX.Y.Z-b<run>-unsigned.ipa` to a GitHub Release.
- **Release IPA (from terminal):**
  ```powershell
  npm run version:patch   # or version:minor / version:major
  git add package.json
  git commit -m "chore(release): v1.0.1"
  git tag -a v1.0.1 -m "Boreal v1.0.1"
  git push origin main --follow-tags
  ```

## FlareStore Sideloading Notes

1. Download the unsigned `.ipa` from GitHub Releases or workflow Artifacts.
2. Sign and install via FlareStore (no JIT or push notifications required).
3. Open **Boreal → Settings → Home Screen Widget** to verify your cert's App Group status:
   - **Green dot (`Live App Group active: group.<id>`):** Interactive `+1` widget taps log silently in the background and sync into Boreal on next open.
   - **Amber dot (`Deep-link fallback mode`):** App Groups were stripped by the signing profile, so tapping a widget tile automatically launches `boreal://quick-log/<id>` to log immediately inside Boreal.
4. Keep an occasional JSON backup (**Settings → Backup & Restore → Export JSON**) in case a certificate gets revoked.
