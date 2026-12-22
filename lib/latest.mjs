// Finds the newest release, so the check can say when a repository is behind. It reads the tags of the
// playbook's public repository through git, which every computer that uses the playbook has. When that
// fails (offline, blocked, no git), there is no notice and nothing else changes.
import { execFileSync } from 'node:child_process';

import { REPO_URL } from './util.mjs';

const parse = (version) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(version))?.slice(1).map(Number) ?? null;

/** Whether release `a` is later than release `b`. Text that is not X.Y.Z is never later or earlier. */
export function isNewer(a, b) {
  const [x, y] = [parse(a), parse(b)];
  if (!x || !y) return false;
  for (let i = 0; i < 3; i += 1) {
    if (x[i] !== y[i]) return x[i] > y[i];
  }
  return false;
}

/** The newest X.Y.Z among the lines `git ls-remote --tags` prints, or null when there is none. */
export function newestTag(refs) {
  let newest = null;
  for (const line of String(refs).split('\n')) {
    const version = /refs\/tags\/v(\d+\.\d+\.\d+)$/.exec(line.trim())?.[1];
    if (version && (newest === null || isNewer(version, newest))) newest = version;
  }
  return newest;
}

/** The newest released version as X.Y.Z, or null when GitHub cannot be reached. */
export function latestVersion() {
  try {
    const refs = execFileSync('git', ['ls-remote', '--tags', '--refs', `${REPO_URL}.git`, 'v*'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    return newestTag(refs);
  } catch {
    return null;
  }
}
