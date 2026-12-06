import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { PLAYBOOK_ROOT, UsageError, VERSION } from './util.mjs';

const PROFILES_DIR = path.join(PLAYBOOK_ROOT, 'profiles');

export function profileNames() {
  return readdirSync(PROFILES_DIR).filter((name) => existsSync(path.join(PROFILES_DIR, name, 'profile.json')));
}

export function loadProfile(name) {
  const file = path.join(PROFILES_DIR, name, 'profile.json');
  if (!existsSync(file)) throw new UsageError(`Unknown profile "${name}". Profiles: ${profileNames().join(', ')}.`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

function filesUnder(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? filesUnder(path.join(dir, entry.name), `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`],
  );
}

const readPlaybookFile = (rel) => readFileSync(path.join(PLAYBOOK_ROOT, rel), 'utf8');
const fillVersion = (text) => text.replaceAll('{{version}}', VERSION);

/** Everything a profile puts into a repository, keyed by the path it lands on. */
export function desiredState(profile) {
  const owned = new Map();
  for (const skill of profile.skills ?? []) {
    const dir = path.join(PLAYBOOK_ROOT, 'skills', skill);
    for (const rel of filesUnder(dir)) owned.set(`.claude/skills/${skill}/${rel}`, readFileSync(path.join(dir, rel), 'utf8'));
  }
  for (const { from, to } of profile.files ?? []) owned.set(to, readPlaybookFile(from));

  const blocks = (profile.blocks ?? []).map(({ file, block, newFileTail }) => ({
    file,
    inner: fillVersion(readPlaybookFile(block)),
    tail: newFileTail ? readPlaybookFile(newFileTail) : '',
  }));
  const createIfMissing = (profile.createIfMissing ?? []).map(({ from, to }) => ({ to, content: readPlaybookFile(from) }));
  return { owned, blocks, createIfMissing, claudeHook: Boolean(profile.claudeHook) };
}
