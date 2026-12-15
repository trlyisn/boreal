'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

/**
 * Pure helper that patches widget / extension version build settings in a
 * project.pbxproj string to match the main app version and build number.
 * @param {string} content
 * @param {string} version
 * @param {string} buildNumber
 * @returns {string}
 */
function patchPbxprojVersions(content, version, buildNumber) {
  let updated = content.replace(
    /MARKETING_VERSION\s*=\s*"?1\.0"?;/g,
    `MARKETING_VERSION = ${version};`
  );

  const targetConfigRegex =
    /(buildSettings\s*=\s*\{[^}]*PRODUCT_BUNDLE_IDENTIFIER\s*=\s*"?[^";]*\.widget"?;[^}]*\})/g;

  updated = updated.replace(targetConfigRegex, (block) => {
    let next = block;
    if (/MARKETING_VERSION\s*=/.test(next)) {
      next = next.replace(
        /MARKETING_VERSION\s*=\s*[^;]+;/g,
        `MARKETING_VERSION = ${version};`
      );
    } else {
      next = next.replace(
        /buildSettings\s*=\s*\{/,
        `buildSettings = {\n\t\t\t\tMARKETING_VERSION = ${version};`
      );
    }

    if (/CURRENT_PROJECT_VERSION\s*=/.test(next)) {
      next = next.replace(
        /CURRENT_PROJECT_VERSION\s*=\s*[^;]+;/g,
        `CURRENT_PROJECT_VERSION = ${buildNumber};`
      );
    } else {
      next = next.replace(
        /buildSettings\s*=\s*\{/,
        `buildSettings = {\n\t\t\t\tCURRENT_PROJECT_VERSION = ${buildNumber};`
      );
    }

    return next;
  });

  return updated;
}

/**
 * Ensures every widget / extension build configuration in project.pbxproj
 * uses the exact same MARKETING_VERSION and CURRENT_PROJECT_VERSION as the main app.
 * @bacons/apple-targets hardcodes `MARKETING_VERSION = "1.0";` on new widget targets.
 */
const withWidgetVersionSync = (config) => {
  return withDangerousMod(config, [
    'ios',
    async (modConfig) => {
      const version = String(modConfig.version || '1.0.0');
      const buildNumber = String(modConfig.ios?.buildNumber || '1');
      const iosRoot = modConfig.modRequest.platformProjectRoot;
      const projectName = modConfig.modRequest.projectName || 'Boreal';
      const pbxPath = path.join(iosRoot, `${projectName}.xcodeproj`, 'project.pbxproj');

      if (!fs.existsSync(pbxPath)) {
        throw new Error(`withWidgetVersionSync: could not find ${pbxPath}`);
      }

      const content = fs.readFileSync(pbxPath, 'utf8');
      fs.writeFileSync(pbxPath, patchPbxprojVersions(content, version, buildNumber), 'utf8');
      return modConfig;
    },
  ]);
};

module.exports = withWidgetVersionSync;
module.exports.patchPbxprojVersions = patchPbxprojVersions;
