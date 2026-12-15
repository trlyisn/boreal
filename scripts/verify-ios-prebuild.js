'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const rootDir = path.resolve(__dirname, '..');
const iosDir = path.join(rootDir, 'ios');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));

function resolveExpectedVersion(baseVersion) {
  const override = process.env.APP_VERSION && process.env.APP_VERSION.trim();
  if (override) return override;
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(String(baseVersion).trim());
  if (!match) return String(baseVersion);
  const rawPatch = process.env.MILESTONE_PATCH && process.env.MILESTONE_PATCH.trim();
  if (rawPatch !== undefined && rawPatch !== '') {
    const milestonePatch = Number(rawPatch);
    if (Number.isInteger(milestonePatch) && milestonePatch >= 0) {
      return `${match[1]}.${match[2]}.${Math.max(Number(match[3]), milestonePatch)}`;
    }
  }
  return String(baseVersion);
}

function resolveExpectedBuild() {
  const raw =
    (process.env.BUILD_NUMBER && process.env.BUILD_NUMBER.trim()) ||
    (process.env.BOREAL_BUILD_NUMBER && process.env.BOREAL_BUILD_NUMBER.trim());
  return raw && /^\d+$/.test(raw) ? raw : '1';
}

const expectedVersion = resolveExpectedVersion(pkg.version);
const expectedBuild = resolveExpectedBuild();
const expectedAppGroup = 'group.com.boreal.app';

const failures = [];
const passes = [];

function check(label, condition, detail = '') {
  if (condition) {
    passes.push(label);
    console.log(`PASS  ${label}`);
  } else {
    failures.push(`${label}${detail ? `: ${detail}` : ''}`);
    console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function findFiles(dir, predicate, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      findFiles(full, predicate, results);
    } else if (predicate(full)) {
      results.push(full);
    }
  }
  return results;
}

check('ios/ directory exists', fs.existsSync(iosDir), 'Run expo prebuild --platform ios first');

const pbxPath = path.join(iosDir, 'Boreal.xcodeproj', 'project.pbxproj');
const pbxExists = fs.existsSync(pbxPath);
check('Boreal.xcodeproj/project.pbxproj exists', pbxExists);

if (pbxExists) {
  const pbx = fs.readFileSync(pbxPath, 'utf8');
  check('Widget target BorealWidget present', pbx.includes('BorealWidget'));
  check('Widget product BorealWidget.appex present', pbx.includes('BorealWidget.appex'));
  check(
    'Embed Foundation Extensions phase present',
    pbx.includes('Embed Foundation Extensions') || pbx.includes('dstSubfolderSpec = 13')
  );

  for (const swiftFile of [
    'SharedStore.swift',
    'QuickLogIntent.swift',
    'BorealWidget.swift',
    'BorealWidgetBundle.swift',
  ]) {
    check(`Widget source ${swiftFile} referenced`, pbx.includes(swiftFile));
  }

  check(
    `MARKETING_VERSION synced to ${expectedVersion}`,
    pbx.includes(`MARKETING_VERSION = ${expectedVersion};`),
    `Expected MARKETING_VERSION = ${expectedVersion}; in project.pbxproj`
  );
  if (expectedVersion !== '1.0') {
    check(
      'No stale hardcoded MARKETING_VERSION = 1.0 left behind',
      !/MARKETING_VERSION\s*=\s*"?1\.0"?;/.test(pbx),
      'Found stale MARKETING_VERSION = 1.0 in project.pbxproj'
    );
  }
  check(
    `CURRENT_PROJECT_VERSION synced to ${expectedBuild}`,
    pbx.includes(`CURRENT_PROJECT_VERSION = ${expectedBuild};`),
    `Expected CURRENT_PROJECT_VERSION = ${expectedBuild};`
  );
}

const infoPlistPath = path.join(iosDir, 'Boreal', 'Info.plist');
if (fs.existsSync(infoPlistPath)) {
  const plist = fs.readFileSync(infoPlistPath, 'utf8');
  check(
    `Info.plist CFBundleShortVersionString = ${expectedVersion}`,
    plist.includes(`<string>${expectedVersion}</string>`)
  );
  check(
    `Info.plist CFBundleVersion = ${expectedBuild}`,
    plist.includes('<key>CFBundleVersion</key>') &&
      plist.includes(`<string>${expectedBuild}</string>`)
  );
  check('Info.plist registers boreal:// URL scheme', plist.includes('<string>boreal</string>'));
} else {
  check('ios/Boreal/Info.plist exists', false);
}

const entitlementsFiles = findFiles(iosDir, (f) => f.endsWith('.entitlements'));
check(
  'Both main app and widget .entitlements exist',
  entitlementsFiles.length >= 2,
  `Found ${entitlementsFiles.length}: ${entitlementsFiles.join(', ')}`
);
for (const file of entitlementsFiles) {
  const xml = fs.readFileSync(file, 'utf8');
  check(
    `App Group ${expectedAppGroup} in ${path.relative(rootDir, file)}`,
    xml.includes(expectedAppGroup)
  );
}

try {
  const autolinkRaw = execSync('npx expo-modules-autolinking resolve --platform ios --json', {
    cwd: rootDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  check(
    'boreal-widget-bridge autolinked for iOS',
    autolinkRaw.includes('boreal-widget-bridge') && autolinkRaw.includes('BorealWidgetBridgeModule')
  );
} catch (err) {
  check('expo-modules-autolinking succeeded', false, String(err.message));
}

console.log(`\nSummary: ${passes.length} passed, ${failures.length} failed.`);
if (failures.length > 0) {
  process.exit(1);
}
