'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

/**
 * Computes the next SemVer version string.
 * @param {string} current
 * @param {'patch' | 'minor' | 'major'} bumpType
 * @returns {string}
 */
function bumpSemver(current, bumpType) {
  const match = SEMVER_RE.exec(String(current).trim());
  if (!match) {
    throw new Error(`Invalid SemVer version: "${current}"`);
  }

  let major = Number(match[1]);
  let minor = Number(match[2]);
  let patch = Number(match[3]);

  if (bumpType === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (bumpType === 'minor') {
    minor += 1;
    patch = 0;
  } else if (bumpType === 'patch') {
    patch += 1;
  } else {
    throw new Error(`Unsupported bump type: "${bumpType}". Use patch, minor, or major.`);
  }

  return `${major}.${minor}.${patch}`;
}

function main() {
  const bumpType = process.argv[2];
  if (!['patch', 'minor', 'major'].includes(bumpType)) {
    console.error('Usage: node scripts/bump-version.js <patch|minor|major>');
    process.exit(1);
  }

  const rootDir = path.resolve(__dirname, '..');
  const pkgPath = path.join(rootDir, 'package.json');
  const raw = fs.readFileSync(pkgPath, 'utf8');
  const pkg = JSON.parse(raw);

  const previous = pkg.version;
  const next = bumpSemver(previous, bumpType);
  pkg.version = next;

  fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

  const tag = `v${next}`;
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ previous, next, tag }));
  } else {
    console.log(`Bumped version ${previous} -> ${next} (tag: ${tag})`);
  }
}

if (require.main === module) {
  main();
}

module.exports = { bumpSemver };
