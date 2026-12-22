// Plans an install, then applies it. Planning only reads, and a plan with conflicts is never applied,
// so a refused install leaves the repository exactly as it was.
import { mkdirSync, readdirSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { blockHash, dropDuplicateImports, findBlock, insertBlock, newFileWithBlock, replaceBlock } from './blocks.mjs';
import { formatLock, parseLock } from './lock.mjs';
import { resolveOptions } from './options.mjs';
import { desiredState, loadProfile } from './profiles.mjs';
import { SETTINGS_FILE, withGuard } from './settings.mjs';
import { LOCK_FILE, lstatOrNull, readIfExists, REPO_URL, sha256, toLF, UsageError, VERSION } from './util.mjs';

const PROJECT_DETAILS = /^## Project details\b/m;

/**
 * Every change an install would make. Reads the repository; writes nothing. `options` are the install
 * options given this time (see options.mjs); the ones not given keep what the lock records.
 */
export function planInstall(dir, profileName, { force = false, options: given = {} } = {}) {
  const profile = loadProfile(profileName);
  const lockText = readIfExists(path.join(dir, LOCK_FILE));
  const old = lockText === null ? null : parseLock(lockText);
  if (old?.profile && old.profile !== profileName) {
    throw new UsageError(`This repository has the "${old.profile}" profile installed. Switching to "${profileName}" is not supported yet.`);
  }
  const options = resolveOptions(profileName, profile, old?.options, given);
  const want = desiredState(profile, options);
  const plan = {
    dir,
    profile: profileName,
    options,
    actions: [],
    conflicts: [],
    warnings: [],
    lock: { version: VERSION, profile: profileName, source: REPO_URL, options, files: new Map(), blocks: new Map() },
  };
  const step = { plan, want, old, force };
  planOwnedFiles(step);
  planRemovals(step);
  planBlocks(step);
  planCreateIfMissing(step);
  if (want.claudeHook) planSettings(step);
  planLock(plan, lockText);
  return plan;
}

function planOwnedFiles({ plan, want, old, force }) {
  for (const [file, content] of want.owned) {
    const wanted = sha256(content);
    plan.lock.files.set(file, wanted);
    const current = readIfExists(path.join(plan.dir, file));
    if (current === null) {
      plan.actions.push({ kind: 'create', file, content });
      continue;
    }
    const currentHash = sha256(current);
    if (currentHash === wanted) {
      plan.actions.push({ kind: 'unchanged', file });
    } else if (!old?.files.has(file)) {
      // Never overwritten, not even with --force: it is the project's own file that happens to share a name.
      plan.conflicts.push({ file, reason: 'already exists and was not installed by agent-playbook. Rename or move it, then install again.' });
    } else if (old.files.get(file) === currentHash || force) {
      plan.actions.push({ kind: 'update', file, content });
    } else {
      plan.conflicts.push({ file, reason: 'was changed after it was installed. Keep a copy of your changes, then run again with --force to overwrite it.' });
    }
  }
}

/** Files an earlier version installed that this version no longer ships. */
function planRemovals({ plan, want, old, force }) {
  for (const [file, locked] of old?.files ?? []) {
    if (want.owned.has(file)) continue;
    const current = readIfExists(path.join(plan.dir, file));
    if (current === null) continue;
    if (sha256(current) === locked || force) {
      plan.actions.push({ kind: 'remove', file });
    } else {
      plan.conflicts.push({ file, reason: 'is no longer part of the playbook but was changed after it was installed. Remove it yourself, or run again with --force.' });
    }
  }
}

function planBlocks({ plan, want, old, force }) {
  for (const { file, inner, tail } of want.blocks) {
    const abs = path.join(plan.dir, file);
    if (lstatOrNull(abs)?.isSymbolicLink()) {
      plan.warnings.push(`${file} is a symbolic link, so it was left alone. Add the agent-playbook block to the file it points to by hand.`);
      continue;
    }
    const wanted = blockHash(inner);
    plan.lock.blocks.set(file, wanted);
    const text = readIfExists(abs);
    if (text === null) {
      plan.actions.push({ kind: 'create', file, content: newFileWithBlock(inner, tail) });
      continue;
    }
    const found = findBlock(text);
    if (found.status === 'malformed') {
      plan.conflicts.push({ file, reason: `has broken agent-playbook markers (${found.reason}). Fix or remove them, then install again.` });
      continue;
    }
    if (found.status === 'none') {
      let content = insertBlock(text, inner);
      if (tail && !PROJECT_DETAILS.test(text)) content = appendSection(content, tail);
      const deduped = dropDuplicateImports(content, inner);
      plan.actions.push({ kind: 'update', file, content: deduped.text, note: noteWithRemovals('block added', deduped.removed) });
      continue;
    }
    const current = blockHash(found.inner);
    if (current === wanted) {
      const deduped = dropDuplicateImports(text, inner);
      if (deduped.removed.length === 0) plan.actions.push({ kind: 'unchanged', file });
      else plan.actions.push({ kind: 'update', file, content: deduped.text, note: noteWithRemovals('', deduped.removed) });
    } else if (old?.blocks.get(file) === current || force) {
      const deduped = dropDuplicateImports(replaceBlock(text, found, inner), inner);
      plan.actions.push({ kind: 'update', file, content: deduped.text, note: noteWithRemovals('block updated', deduped.removed) });
    } else if (!old?.blocks.has(file)) {
      plan.conflicts.push({ file, reason: 'has an agent-playbook block that .agent-playbook.lock does not record. Run again with --force to replace it.' });
    } else {
      plan.conflicts.push({ file, reason: 'has an agent-playbook block that was edited after it was installed. Move your notes outside the markers, or run again with --force to overwrite them.' });
    }
  }
}

/** Starter files the project owns from then on, such as the pull request template. */
function planCreateIfMissing({ plan, want }) {
  for (const { to, content } of want.createIfMissing) {
    if (lstatOrNull(path.join(plan.dir, to)) === null) plan.actions.push({ kind: 'create', file: to, content, note: 'yours to edit' });
  }
}

function planSettings({ plan }) {
  const current = readIfExists(path.join(plan.dir, SETTINGS_FILE));
  let next;
  try {
    next = withGuard(current ?? undefined);
  } catch (error) {
    plan.conflicts.push({ file: SETTINGS_FILE, reason: `is not valid settings JSON (${error.message}). Fix it, then install again.` });
    return;
  }
  // withGuard keeps key order, so equal serialisations mean nothing would change.
  if (current !== null && JSON.stringify(JSON.parse(current)) === JSON.stringify(JSON.parse(next))) {
    plan.actions.push({ kind: 'unchanged', file: SETTINGS_FILE });
    return;
  }
  plan.actions.push({ kind: current === null ? 'create' : 'update', file: SETTINGS_FILE, content: next, note: 'guard hook registered' });
}

/** Last, so the lock is only written once everything it records is in place. */
function planLock(plan, lockText) {
  const content = formatLock(plan.lock);
  const kind = lockText === null ? 'create' : toLF(lockText) === content ? 'unchanged' : 'update';
  plan.actions.push({ kind, file: LOCK_FILE, content });
}

/** The note install prints beside a block file, naming the imports it removed, if any. */
function noteWithRemovals(note, removed) {
  if (removed.length === 0) return note;
  const dropped = `repeated ${[...new Set(removed)].join(', ')} import removed`;
  return note ? `${note}, ${dropped}` : dropped;
}

function appendSection(text, section) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const body = toLF(section).trim().replace(/\n/g, eol);
  return `${text.replace(/(\r?\n)+$/, '')}${eol}${eol}${body}${eol}`;
}

export function applyInstall(plan) {
  if (plan.conflicts.length > 0) throw new Error('A plan with conflicts cannot be applied.');
  for (const { kind, file, content } of plan.actions) {
    const abs = path.join(plan.dir, file);
    if (kind === 'create' || kind === 'update') {
      mkdirSync(path.dirname(abs), { recursive: true });
      writeFileSync(abs, content);
    } else if (kind === 'remove') {
      rmSync(abs);
      removeEmptyParents(plan.dir, path.dirname(abs));
    }
  }
}

function removeEmptyParents(root, dir) {
  const top = path.resolve(root);
  for (let current = path.resolve(dir); current.startsWith(`${top}${path.sep}`); current = path.dirname(current)) {
    if (readdirSync(current).length > 0) return;
    rmdirSync(current);
  }
}
