// .agent-playbook.lock records what was installed: the version, the profile, and a hash of every file
// and block the playbook owns. Upgrades use it to tell untouched files from local edits; the check
// command uses it to notice edits. One entry per line so it diffs cleanly in a pull request.

export function parseLock(text) {
  const lock = { version: null, profile: null, source: null, files: new Map(), blocks: new Map() };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [kind, value, ...rest] = line.split(/\s+/);
    if (kind === 'version') lock.version = value;
    else if (kind === 'profile') lock.profile = value;
    else if (kind === 'source') lock.source = value;
    else if (kind === 'file') lock.files.set(rest.join(' '), value);
    else if (kind === 'block') lock.blocks.set(rest.join(' '), value);
    else throw new Error(`unrecognised line in .agent-playbook.lock: ${line}`);
  }
  return lock;
}

export function formatLock({ version, profile, source, files, blocks }) {
  const sorted = (entries) => [...entries].sort(([a], [b]) => a.localeCompare(b));
  return [
    '# Written by agent-playbook. Do not edit: the installer and the playbook check read it.',
    `version ${version}`,
    `profile ${profile}`,
    `source ${source}`,
    ...sorted(files).map(([file, hash]) => `file ${hash} ${file}`),
    ...sorted(blocks).map(([file, hash]) => `block ${hash} ${file}`),
    '',
  ].join('\n');
}
