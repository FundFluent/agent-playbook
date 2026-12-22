import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { placeholders } from './options.mjs';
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

/** Replaces {{version}}, {{staging}}, {{production}} and {{prototype}}; any other {{name}} is left as it is. */
const fill = (text, values) => text.replace(/\{\{(\w+)\}\}/g, (whole, name) => (Object.hasOwn(values, name) ? values[name] : whole));

/**
 * Everything a profile puts into a repository, keyed by the path it lands on. Procedures and blocks are
 * written with the names from `options`, the install options the lock records.
 */
export function desiredState(profile, options = {}) {
  const values = { version: VERSION, ...placeholders(options) };
  const owned = new Map();
  for (const skill of profile.skills ?? []) {
    const dir = path.join(PLAYBOOK_ROOT, 'skills', skill);
    for (const rel of filesUnder(dir)) owned.set(`.claude/skills/${skill}/${rel}`, fill(readFileSync(path.join(dir, rel), 'utf8'), values));
  }
  // Copied as they are: the guard reads the branch names from the lock when it runs.
  for (const { from, to } of profile.files ?? []) owned.set(to, readPlaybookFile(from));

  const blocks = (profile.blocks ?? []).map(({ file, block, newFileTail }) => ({
    file,
    inner: fill(readPlaybookFile(block), values),
    tail: newFileTail ? readPlaybookFile(newFileTail) : '',
  }));
  const createIfMissing = (profile.createIfMissing ?? []).map(({ from, to }) => ({ to, content: readPlaybookFile(from) }));
  return { owned, blocks, createIfMissing, claudeHook: Boolean(profile.claudeHook) };
}
