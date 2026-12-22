// Compares a repository with what this version of the playbook installs. The truth comes from the
// playbook itself, not from the lock, so editing the lock does not hide an edited file. The lock only
// supplies the install options, which say what names the procedures and the blocks were written with.
import path from 'node:path';

import { blockHash, findBlock } from './blocks.mjs';
import { lockVersion, parseLock } from './lock.mjs';
import { desiredState, loadProfile } from './profiles.mjs';
import { hasGuard, SETTINGS_FILE } from './settings.mjs';
import { LOCK_FILE, lstatOrNull, readIfExists, sha256, VERSION } from './util.mjs';

export function check(dir) {
  const result = { profile: null, version: null, problems: [], notes: [] };
  const lockText = readIfExists(path.join(dir, LOCK_FILE));
  if (lockText === null) {
    result.problems.push(`${LOCK_FILE} is missing. Run agent-playbook install first.`);
    return result;
  }
  result.version = lockVersion(lockText);
  if (result.version !== VERSION) {
    result.problems.push(`${LOCK_FILE} records version ${result.version}, but this is agent-playbook ${VERSION}. Run the check from version ${result.version}.`);
    return result;
  }
  const lock = parseLock(lockText);
  result.profile = lock.profile;

  const want = desiredState(loadProfile(lock.profile), lock.options);
  let lockMatches = lock.files.size === want.owned.size;

  for (const [file, content] of want.owned) {
    const expected = sha256(content);
    if (lock.files.get(file) !== expected) lockMatches = false;
    const current = readIfExists(path.join(dir, file));
    if (current === null) result.problems.push(`${file} is missing.`);
    else if (sha256(current) !== expected) result.problems.push(`${file} was changed.`);
  }

  for (const { file, inner } of want.blocks) {
    const abs = path.join(dir, file);
    if (lstatOrNull(abs)?.isSymbolicLink()) {
      result.notes.push(`${file} is a symbolic link, so its block was not checked.`);
      continue;
    }
    const expected = blockHash(inner);
    if (lock.blocks.get(file) !== expected) lockMatches = false;
    const text = readIfExists(abs);
    if (text === null) {
      result.problems.push(`${file} is missing.`);
      continue;
    }
    const found = findBlock(text);
    if (found.status === 'none') result.problems.push(`${file} has no agent-playbook block.`);
    else if (found.status === 'malformed') result.problems.push(`${file} has broken agent-playbook markers (${found.reason}).`);
    else if (blockHash(found.inner) !== expected) result.problems.push(`${file}: the agent-playbook block was changed.`);
  }
  for (const file of lock.blocks.keys()) {
    if (!want.blocks.some((block) => block.file === file)) lockMatches = false;
  }

  if (want.claudeHook) {
    const settings = readIfExists(path.join(dir, SETTINGS_FILE));
    if (settings === null) {
      result.problems.push(`${SETTINGS_FILE} is missing, so the guard is not registered.`);
    } else {
      try {
        if (!hasGuard(settings)) result.problems.push(`${SETTINGS_FILE} does not register the agent-playbook guard.`);
      } catch {
        result.problems.push(`${SETTINGS_FILE} is not valid JSON.`);
      }
    }
  }

  if (!lockMatches) result.problems.push(`${LOCK_FILE} does not match the files of version ${VERSION}. Run install again to rewrite it.`);
  return result;
}
