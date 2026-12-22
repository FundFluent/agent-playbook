import { execFileSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import path from 'node:path';

import { check } from './check.mjs';
import { deployGuard } from './deploy-guard.mjs';
import { applyInstall, planInstall } from './install.mjs';
import { isNewer, latestVersion } from './latest.mjs';
import { OPTION_KEYS, repositoryName } from './options.mjs';
import { loadProfile, profileNames } from './profiles.mjs';
import { PLAYBOOK_ROOT, REPO_URL, UsageError, VERSION } from './util.mjs';

const usage = () => `agent-playbook ${VERSION}

Usage:
  agent-playbook install <profile> [dir] [--force] [--dry-run]
  agent-playbook check [dir]
  agent-playbook deploy-guard [--since <sha>] [--base <branch>]
  agent-playbook --help | --version

Options of install product, which later installs keep:
  --staging-branch <name>              the branch that deploys staging (develop when not given)
  --production-branch <name>           the branch that deploys production (main when not given)
  --prototype-repository <owner/name>  the prototype, whose pull requests merge without a question;
                                       none takes it off the record

Profiles: ${profileNames().join(', ')}
Documentation: ${REPO_URL}#readme`;

function parseArgs(argv) {
  const flags = { force: false, dryRun: false, help: false, version: false, since: undefined, base: undefined, options: {} };
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const [, arg, attached] = /^(--[^=]+)=([\s\S]*)$/.exec(argv[i]) ?? [null, argv[i], undefined];
    const option = arg.startsWith('--') && OPTION_KEYS.includes(arg.slice(2)) ? arg.slice(2) : null;
    const takesValue = option !== null || arg === '--since' || arg === '--base';
    if (attached !== undefined && !takesValue) throw new UsageError(`Unknown option ${argv[i]}.`);
    if (arg === '--force') flags.force = true;
    else if (arg === '--dry-run') flags.dryRun = true;
    else if (arg === '--help' || arg === '-h') flags.help = true;
    else if (arg === '--version' || arg === '-v') flags.version = true;
    else if (takesValue) {
      const value = attached ?? argv[i += 1];
      if (!value || value.startsWith('-')) throw new UsageError(`${arg} needs a value.`);
      if (option) flags.options[option] = value;
      else flags[arg.slice(2)] = value;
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

/** owner/name of the repository in `dir` on github.com, or null. */
function originOf(dir) {
  try {
    return repositoryName(execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch {
    return null;
  }
}

function install(rest, flags, cwd, out, err) {
  const [profile, target = '.'] = rest;
  if (!profile) throw new UsageError('install needs a profile.');
  const dir = resolveDir(cwd, target);
  const note = repositoryNote(dir);
  const plan = planInstall(dir, profile, { force: flags.force, options: flags.options });
  const prototype = plan.options['prototype-repository'];
  if (prototype && prototype.toLowerCase() === originOf(dir)?.toLowerCase()) {
    throw new UsageError(`${prototype} is this repository itself. --prototype-repository names the separate repository this product is designed in.`);
  }

  out(`agent-playbook ${VERSION}: ${flags.dryRun ? 'dry run of' : 'installing'} the ${profile} profile in ${dir}`);
  if (note) out(`  note: ${note}`);
  const options = Object.entries(plan.options).map(([key, value]) => `${key} ${value}`);
  if (options.length > 0) out(`  options: ${options.join(', ')}`);
  if (loadProfile(profile).options?.includes('prototype-repository') && !prototype) {
    out('  note: no prototype repository is recorded, so the guard asks before a pull request into the prototype\'s main is merged from here. Record it with --prototype-repository <owner/name>.');
  }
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

/**
 * Says when a later release exists. It never changes the result of the check, and it only looks when the
 * check ran from the version the lock names, since that is the version the notice compares with.
 */
function upgradeNotice(result, latest, out) {
  if (result.version !== VERSION) return;
  const newest = latest();
  if (!newest || !isNewer(newest, VERSION)) return;
  const text = `agent-playbook ${newest} is out, and this repository has ${VERSION}. To upgrade, run from the repository root: npx --yes github:FundFluent/agent-playbook#v${newest} install ${result.profile}`;
  // In GitHub Actions a notice shows on the run's summary page, where a line in the log would be missed.
  out(process.env.GITHUB_ACTIONS === 'true' ? `::notice title=agent-playbook ${newest} is available::${text}` : `  note: ${text}`);
}

function runCheck(rest, cwd, out, err, latest) {
  const dir = resolveDir(cwd, rest[0] ?? '.');
  const result = check(dir);
  for (const note of result.notes) out(`  note: ${note}`);
  if (result.problems.length === 0) {
    out(`agent-playbook ${VERSION}: the ${result.profile} profile in ${dir} is intact.`);
    upgradeNotice(result, latest, out);
    return 0;
  }
  err(`agent-playbook ${VERSION}: problems in ${dir}`);
  for (const problem of result.problems) err(`  ${problem}`);
  if (result.version === VERSION) {
    err(`\nThese files belong to agent-playbook. Undo the changes, or restore them with:\n  npx --yes github:FundFluent/agent-playbook#v${VERSION} install ${result.profile} --force`);
  }
  upgradeNotice(result, latest, out);
  return 1;
}

/** `latest` returns the newest released version, or null; tests pass their own so they stay off the network. */
export async function main(argv, { cwd = process.cwd(), out = console.log, err = console.error, latest = latestVersion } = {}) {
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
    const [option] = Object.keys(flags.options);
    if (option && command !== 'install') throw new UsageError(`--${option} belongs to install.`);
    if (command === 'install') return install(rest, flags, cwd, out, err);
    if (command === 'check') return runCheck(rest, cwd, out, err, latest);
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
