import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const PLAYBOOK_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const VERSION = JSON.parse(readFileSync(path.join(PLAYBOOK_ROOT, 'package.json'), 'utf8')).version;
export const REPO_URL = 'https://github.com/FundFluent/agent-playbook';
export const LOCK_FILE = '.agent-playbook.lock';

/** A mistake in how the command was called. The CLI prints the message and exits with 2. */
export class UsageError extends Error {}

export function toLF(text) {
  return text.replace(/\r\n/g, '\n');
}

/** Hash used for the lock file. Line endings are normalised so a CRLF checkout does not look modified. */
export function sha256(text) {
  return createHash('sha256').update(toLF(text)).digest('hex');
}

/** The entry itself, not what a symbolic link points to; null when nothing is there. */
export function lstatOrNull(file) {
  try {
    return lstatSync(file);
  } catch {
    return null;
  }
}

export function readIfExists(file) {
  return lstatOrNull(file) ? readFileSync(file, 'utf8') : null;
}
