import { execFileSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';

import { check } from './check.mjs';
import { deployGuard } from './deploy-guard.mjs';
import { applyInstall, planInstall } from './install.mjs';
import { profileNames } from './profiles.mjs';
import { PLAYBOOK_ROOT, REPO_URL, UsageError, VERSION } from './util.mjs';

const usage = () => `agent-playbook ${VERSION}

Usage:
  agent-playbook install <profile> [dir] [--force] [--dry-run]
  agent-playbook check [dir]
  agent-playbook deploy-guard [--since <sha>] [--base <branch>]
  agent-playbook --help | --version

Profiles: ${profileNames().join(', ')}
Documentation: ${REPO_URL}#readme`;

function parseArgs(argv) {
  const flags = { force: false, dryRun: false, help: false, version: false, since: undefined, base: undefined };
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--force') flags.force = true;
    else if (arg === '--dry-run') flags.dryRun = true;
    else if (arg === '--help' || arg === '-h') flags.help = true;
    else if (arg === '--version' || arg === '-v') flags.version = true;
    else if (arg === '--since' || arg === '--base') {
      const value = argv[i + 1];
      if (!value || value.startsWith('-')) throw new UsageError(`${arg} needs a value.`);
      flags[arg.slice(2)] = value;
      i += 1;
    } else if (arg.startsWith('-')) throw new UsageError(`Unknown option ${arg}.`);
    else positional.push(arg);
  }
  return { flags, positional };
}

function resolveDir(cwd, target) {
  const dir = path.resolve(cwd, target);
  if (!existsSync(dir)) throw new UsageError(`${dir} does not exist.`);
  return dir;
}

/** Installing into a subfolder by mistake would put .claude/ in the wrong place, so refuse it. */
function repositoryNote(dir) {
  let top;
  try {
    top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return `${dir} is not a Git repository.`;
  }
  // The native call returns one spelling per folder: Windows may give c:\ or C:\, short or long names.
  if (realpathSync.native(top) !== realpathSync.native(dir)) {
    throw new UsageError(`${dir} is inside the repository at ${top}. Run install from the repository root, or pass the root as [dir].`);
  }
  return null;
}

function install(rest, flags, cwd, out, err) {
  const [profile, target = '.'] = rest;
  if (!profile) throw new UsageError('install needs a profile.');
  const dir = resolveDir(cwd, target);
  const note = repositoryNote(dir);
  const plan = planInstall(dir, profile, { force: flags.force });

  out(`agent-playbook ${VERSION}: ${flags.dryRun ? 'dry run of' : 'installing'} the ${profile} profile in ${dir}`);
  if (note) out(`  note: ${note}`);
  let unchanged = 0;
  for (const action of plan.actions) {
    if (action.kind === 'unchanged') unchanged += 1;
    else out(`  ${action.kind.padEnd(7)} ${action.file}${action.note ? `  (${action.note})` : ''}`);
  }
  if (unchanged > 0) out(`  ${unchanged} already up to date`);
  for (const warning of plan.warnings) out(`  warning: ${warning}`);

  if (plan.conflicts.length > 0) {
    err('\nNothing was changed. Resolve these first:');
    for (const { file, reason } of plan.conflicts) err(`  ${file} ${reason}`);
    return 1;
  }
  if (flags.dryRun) {
    out('\nDry run: nothing was written.');
    return 0;
  }
  applyInstall(plan);

  const steps = [
    'Fill in the Project details section of AGENTS.md. Never put passwords, tokens or keys there.',
    'Review the changes and commit them in one pull request.',
  ];
  if (existsSync(path.join(PLAYBOOK_ROOT, 'profiles', profile, 'github'))) {
    steps.push(`Optional GitHub workflows: ${REPO_URL}/tree/v${VERSION}/profiles/${profile}/github`);
  }
  out(`\nDone. Next:\n${steps.map((step, index) => `  ${index + 1}. ${step}`).join('\n')}`);
  return 0;
}

function runCheck(rest, cwd, out, err) {
  const dir = resolveDir(cwd, rest[0] ?? '.');
  const result = check(dir);
  for (const note of result.notes) out(`  note: ${note}`);
  if (result.problems.length === 0) {
    out(`agent-playbook ${VERSION}: the ${result.profile} profile in ${dir} is intact.`);
    return 0;
  }
  err(`agent-playbook ${VERSION}: problems in ${dir}`);
  for (const problem of result.problems) err(`  ${problem}`);
  if (result.version === VERSION) {
    err(`\nThese files belong to agent-playbook. Undo the changes, or restore them with:\n  npx --yes github:FundFluent/agent-playbook#v${VERSION} install ${result.profile} --force`);
  }
  return 1;
}

export async function main(argv, { cwd = process.cwd(), out = console.log, err = console.error } = {}) {
  try {
    const { flags, positional } = parseArgs(argv);
    if (flags.version) {
      out(VERSION);
      return 0;
    }
    const [command, ...rest] = positional;
    if (flags.help) {
      out(usage());
      return 0;
    }
    if (!command) {
      err(usage());
      return 2;
    }
    if (command === 'install') return install(rest, flags, cwd, out, err);
    if (command === 'check') return runCheck(rest, cwd, out, err);
    if (command === 'deploy-guard') return await deployGuard({ since: flags.since, base: flags.base ?? 'main', cwd, log: out });
    throw new UsageError(`Unknown command "${command}".`);
  } catch (error) {
    if (error instanceof UsageError) {
      err(`agent-playbook: ${error.message}\n\n${usage()}`);
      return 2;
    }
    err(`agent-playbook: ${error.message}`);
    return 1;
  }
}
