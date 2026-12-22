import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { applyInstall, planInstall } from '../lib/install.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const HOOK = path.join(ROOT, 'hooks', 'agent-playbook-guard.mjs');

const leftovers = [];
process.on('exit', () => {
  for (const dir of leftovers) rmSync(dir, { recursive: true, force: true });
});

/** A fresh directory, removed after the test `t`, or when the process exits if there is no `t`. */
export function tempDir(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'agent-playbook-test-'));
  if (t) t.after(() => rmSync(dir, { recursive: true, force: true }));
  else leftovers.push(dir);
  return dir;
}

export function git(dir, ...args) {
  const config = ['-c', 'user.name=[TEST] fixture', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null'];
  return execFileSync('git', [...config, ...args], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function initRepo(dir) {
  git(dir, 'init', '-q', '-b', 'main');
  return dir;
}

/** An empty repository with these remotes, given as name: address. Nothing in the tests reaches them. */
export function clone(remotes) {
  const dir = initRepo(tempDir());
  for (const [name, address] of Object.entries(remotes)) git(dir, 'remote', 'add', name, address);
  return dir;
}

export function write(dir, rel, content) {
  const file = path.join(dir, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

export function read(dir, rel) {
  return readFileSync(path.join(dir, rel), 'utf8');
}

/** Every file under `dir` except .git, keyed by relative path. */
export function snapshot(dir) {
  const files = {};
  const walk = (rel) => {
    for (const entry of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      if (entry.name === '.git') continue;
      const child = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(child);
      else if (entry.isFile()) files[child] = readFileSync(path.join(dir, child), 'utf8');
    }
  };
  walk('');
  return files;
}

export function install(dir, profile = 'prototype', options = {}) {
  const plan = planInstall(dir, profile, options);
  if (plan.conflicts.length === 0) applyInstall(plan);
  return plan;
}

/** A product repository at github.com/owner/name with its two branches, on feature/x. */
export function productRepository(options = {}, [production, staging] = ['main', 'develop']) {
  const dir = clone({ origin: 'https://github.com/owner/name.git' });
  write(dir, 'src/page.txt', 'v1\n');
  install(dir, 'product', { options });
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', '[TEST] baseline');
  if (production !== 'main') git(dir, 'branch', production);
  if (staging !== 'main') git(dir, 'branch', staging);
  git(dir, 'switch', '-q', '-c', 'feature/x');
  return dir;
}

/** What Claude Code sends the guard, and the environment it runs in. GH_REPO and the like start empty, so
 * values from the environment the tests run in do not change what the guard decides. */
const call = (project, toolName, toolInput, { env = {}, cwd = project } = {}) => ({
  input: JSON.stringify({ session_id: 'test', hook_event_name: 'PreToolUse', cwd, tool_name: toolName, tool_input: toolInput }),
  env: { ...process.env, CLAUDE_PROJECT_DIR: project, AGENT_PLAYBOOK_GUARD: '', GH_REPO: '', GH_HOST: '', GIT_DIR: undefined, GIT_WORK_TREE: undefined, ...env },
});

function answer(status, stdout, stderr) {
  if (status !== 0) throw new Error(`guard exited with ${status}: ${stderr}`);
  const output = stdout.trim();
  return output ? JSON.parse(output).hookSpecificOutput ?? JSON.parse(output) : { permissionDecision: 'allow' };
}

/** Runs the guard the way Claude Code does and returns its hookSpecificOutput (allow when silent). */
export function runHook(project, toolName, toolInput, options) {
  const { input, env } = call(project, toolName, toolInput, options);
  const { status, stdout, stderr } = spawnSync(process.execPath, [HOOK], { input, env, encoding: 'utf8' });
  return answer(status, stdout, stderr);
}

/** As runHook, for a list of tool inputs, a few at a time: each run is a process of its own. */
export async function runHooks(project, toolName, toolInputs, options) {
  const results = new Array(toolInputs.length);
  const one = (toolInput) => new Promise((resolve, reject) => {
    const { input, env } = call(project, toolName, toolInput, options);
    const child = spawn(process.execPath, [HOOK], { env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (status) => {
      try {
        resolve(answer(status, stdout, stderr));
      } catch (error) {
        reject(error);
      }
    });
    child.stdin.end(input);
  });
  let next = 0;
  const worker = async () => {
    while (next < toolInputs.length) {
      const index = next;
      next += 1;
      results[index] = await one(toolInputs[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, os.cpus().length, toolInputs.length) }, worker));
  return results;
}

// A stand-in for gh that answers `pr view` with the address and the base branch of a pull request: 12 goes
// into develop, 13 into main, 15 into staging, and any other number fails, as gh does for one it cannot
// find. With none named it answers for the current branch's, which is 12. It takes the repository the way
// gh does: from a web address, then --repo, then GH_REPO, then the folder's remotes, upstream before origin.
// It writes each call's arguments, and the GH_REPO it ran with, to GH_CALLS.
const FAKE_GH = `#!${process.execPath}
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.GH_CALLS, JSON.stringify({ args, repo: process.env.GH_REPO ?? null }) + '\\n');
if (args[0] !== 'pr' || args[1] !== 'view') process.exit(1);
const selector = args.includes('--') ? args[args.indexOf('--') + 1] : '12';
const address = /^https:\\/\\/github\\.com\\/([^/]+\\/[^/]+)\\/pull\\/(\\d+)/.exec(selector);
const number = address ? address[2] : selector.replace(/^#/, '');
const base = { 12: 'develop', 13: 'main', 15: 'staging' }[number];
const git = (...rest) => { try { return execFileSync('git', rest, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
const folder = () => {
  const names = git('remote').split('\\n').filter(Boolean).sort((a, b) => (a === 'upstream' ? -1 : b === 'upstream' ? 1 : 0));
  const marked = names.find((name) => git('config', '--get', 'remote.' + name + '.gh-resolved')) ?? names[0];
  return git('remote', 'get-url', marked).replace(/^.*github\\.com[:/]/, '').replace(/\\.git$/, '');
};
const repo = address ? address[1] : (args.find((a) => a.startsWith('--repo=')) ?? '').slice(7) || process.env.GH_REPO || folder();
if (!base || !repo) process.exit(1);
console.log('https://github.com/' + repo + '/pull/' + number + '\\t' + base);
`;
export const NO_FAKE_GH = process.platform === 'win32' && 'the stand-in for gh is a script, which Windows does not run without a shell';

/** A folder that holds the stand-in as `gh`, and the environment that puts it first on the PATH. */
export function fakeGh() {
  const bin = tempDir();
  write(bin, 'gh', FAKE_GH);
  chmodSync(path.join(bin, 'gh'), 0o755);
  const calls = path.join(tempDir(), 'calls.jsonl');
  return { calls, env: { PATH: `${bin}${path.delimiter}${process.env.PATH}`, GH_CALLS: calls } };
}

/** The calls the stand-in has written down so far. */
export const recorded = (calls) => (existsSync(calls) ? readFileSync(calls, 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : []);

export const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
