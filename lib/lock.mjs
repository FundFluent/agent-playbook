// .agent-playbook.lock records what was installed: the version, the profile, the options chosen at
// install, and a hash of every file and block the playbook owns. Upgrades use it to tell untouched files
// from local edits and to keep the options; the check command uses it to notice edits; the guard reads
// the profile and the options. One entry per line so it diffs cleanly in a pull request.
import { OPTION_KEYS } from './options.mjs';
import { LOCK_FILE } from './util.mjs';

/** The version a lock records. Read on its own, since another version may write lines this one does not know. */
export const lockVersion = (text) => /^\s*version\s+(\S+)\s*$/m.exec(text)?.[1] ?? null;

export function parseLock(text) {
  const lock = { version: null, profile: null, source: null, options: {}, files: new Map(), blocks: new Map() };
  // Two values for one setting come from a merge conflict resolved by keeping both sides. Neither can be trusted.
  const record = (target, kind, value) => {
    if ((target[kind] ?? value) !== value) throw new Error(`${LOCK_FILE} records ${kind} twice, as ${target[kind]} and as ${value}. Keep the right line, then run this again.`);
    target[kind] = value;
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [kind, value, ...rest] = line.split(/\s+/);
    if (kind === 'version' || kind === 'profile' || kind === 'source') record(lock, kind, value);
    else if (OPTION_KEYS.includes(kind)) record(lock.options, kind, value);
    else if (kind === 'file') lock.files.set(rest.join(' '), value);
    else if (kind === 'block') lock.blocks.set(rest.join(' '), value);
    else throw new Error(`unrecognised line in ${LOCK_FILE}: ${line}`);
  }
  return lock;
}

export function formatLock({ version, profile, source, options = {}, files, blocks }) {
  const sorted = (entries) => [...entries].sort(([a], [b]) => a.localeCompare(b));
  return [
    '# Written by agent-playbook. Do not edit: the installer and the playbook check read it.',
    `version ${version}`,
    `profile ${profile}`,
    `source ${source}`,
    ...OPTION_KEYS.filter((key) => options[key] !== undefined).map((key) => `${key} ${options[key]}`),
    ...sorted(files).map(([file, hash]) => `file ${hash} ${file}`),
    ...sorted(blocks).map(([file, hash]) => `block ${hash} ${file}`),
    '',
  ].join('\n');
}
