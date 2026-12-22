// Settings chosen when a profile is installed. They are recorded in .agent-playbook.lock, so an upgrade
// keeps them, the procedures are written with them, and the guard reads them. Only the product takes
// any: a prototype always works on develop and main.
import { LOCK_FILE, UsageError } from './util.mjs';

/** Each option is `--<key> <value>` on the command line and `<key> <value>` in the lock. */
export const OPTION_KEYS = ['staging-branch', 'production-branch', 'prototype-repository'];

const DEFAULTS = { 'staging-branch': 'develop', 'production-branch': 'main' };
/** Given as the prototype repository, takes the recorded one off the record. */
const NONE = 'none';

/**
 * Whether the text names a branch the way GitHub shows it. Git allows more than this; a name with the
 * remote or refs/heads/ in front would leave the branch itself unprotected, so those are refused.
 */
function isBranchName(text) {
  return /^[A-Za-z0-9][\w./-]*$/.test(text) && !/^(origin|refs)\//.test(text) && text !== 'HEAD'
    && text.split('/').every((part) => part !== '' && !/^\.|\.\.|\.$|\.lock$/.test(part));
}

/** owner/name of a repository on github.com, from owner/name or from any address of it; null for anything else. */
export function repositoryName(text) {
  const [, name] = /^(?:(?:https?:\/\/|ssh:\/\/)?(?:[\w-]+@)?(?:www\.)?github\.com[/:])?([A-Za-z0-9][\w.-]*\/[\w.-]+?)(?:\.git)?\/?$/i.exec(String(text).trim()) ?? [];
  return name && !/\/\.+$/.test(name) ? name : null;
}

/**
 * The options an install records: what was given on the command line, else what the last install
 * recorded, else the default. Throws a UsageError for an option the profile does not take, and for a
 * value that is not a branch name or a repository.
 */
export function resolveOptions(profileName, profile, recorded = {}, given = {}) {
  const takes = profile.options ?? [];
  for (const key of Object.keys(given)) {
    if (!takes.includes(key)) throw new UsageError(`--${key} does not apply to the ${profileName} profile.`);
  }
  const options = {};
  for (const key of takes) {
    const value = given[key] ?? recorded[key] ?? DEFAULTS[key];
    if (value === undefined || (key === 'prototype-repository' && value === NONE)) continue;
    const source = given[key] === undefined && recorded[key] !== undefined ? `${key} in ${LOCK_FILE}` : `--${key}`;
    if (key === 'prototype-repository') {
      options[key] = repositoryName(value);
      if (options[key] === null) throw new UsageError(`${source} takes owner/name of a repository on github.com, or ${NONE}, not "${value}".`);
    } else {
      options[key] = value;
      if (!isBranchName(value)) throw new UsageError(`${source} takes a branch name as GitHub shows it, such as develop or release/next, not "${value}".`);
    }
  }
  if (options['staging-branch'] !== undefined && options['staging-branch'] === options['production-branch']) {
    throw new UsageError(`The staging branch and the production branch cannot both be ${options['staging-branch']}.`);
  }
  return options;
}

/** What the procedures and blocks are written with, besides the version. */
export function placeholders(options = {}) {
  const prototype = options['prototype-repository'];
  return {
    staging: options['staging-branch'] ?? DEFAULTS['staging-branch'],
    production: options['production-branch'] ?? DEFAULTS['production-branch'],
    prototype: prototype ? `\`${prototype}\`` : 'none is on record: the engineering team names it with the install option `--prototype-repository`',
  };
}
