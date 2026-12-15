'use strict';

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

/**
 * Parses a SemVer string into major, minor, and patch integers.
 * Returns null if the string does not start with X.Y.Z.
 * @param {string} version
 * @returns {{ major: number; minor: number; patch: number } | null}
 */
function parseMajorMinorPatch(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(String(version || '').trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

/**
 * Given commit versions ordered newest -> oldest, returns the index of the
 * oldest contiguous commit matching `currentMajor.currentMinor`.
 * @param {string} currentVersion
 * @param {(string | null)[]} commitVersionsNewestFirst
 * @returns {number}
 */
function findOldestContiguousMilestoneIndex(currentVersion, commitVersionsNewestFirst) {
  const current = parseMajorMinorPatch(currentVersion);
  if (!current || commitVersionsNewestFirst.length === 0) return -1;

  let milestoneIdx = -1;
  for (let i = 0; i < commitVersionsNewestFirst.length; i += 1) {
    const parsed = parseMajorMinorPatch(commitVersionsNewestFirst[i] || '');
    if (!parsed) break;
    if (parsed.major === current.major && parsed.minor === current.minor) {
      milestoneIdx = i;
    } else {
      break;
    }
  }
  return milestoneIdx;
}

/**
 * Resolves the milestone-scoped patch count from git history:
 * Walks `git log --format=%H -- package.json` newest -> oldest to find the
 * oldest contiguous commit matching package.json's `major.minor` release line,
 * then counts `git rev-list --count <milestoneSha>..HEAD`.
 */
function resolveMilestonePatch(cwd = path.resolve(__dirname, '..')) {
  try {
    const pkgPath = path.join(cwd, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const currentVersion = String(pkg.version || '1.0.0');
    const current = parseMajorMinorPatch(currentVersion);
    if (!current) return 0;

    const logOutput = execFileSync('git', ['log', '--format=%H', '--', 'package.json'], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();

    if (!logOutput) return 0;
    const commits = logOutput.split(/\r?\n/).filter(Boolean);

    const commitVersions = commits.map((sha) => {
      try {
        const rawPkg = execFileSync('git', ['show', `${sha}:package.json`], {
          cwd,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
        });
        return String(JSON.parse(rawPkg).version || '');
      } catch {
        return null;
      }
    });

    const milestoneIdx = findOldestContiguousMilestoneIndex(currentVersion, commitVersions);
    if (milestoneIdx < 0) return 0;

    const milestoneSha = commits[milestoneIdx];
    const countRaw = execFileSync('git', ['rev-list', '--count', `${milestoneSha}..HEAD`], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();

    const parsedCount = Number(countRaw);
    return Number.isInteger(parsedCount) && parsedCount >= 0 ? parsedCount : 0;
  } catch {
    return 0;
  }
}

if (require.main === module) {
  console.log(resolveMilestonePatch());
}

module.exports = {
  parseMajorMinorPatch,
  findOldestContiguousMilestoneIndex,
  resolveMilestonePatch,
};
