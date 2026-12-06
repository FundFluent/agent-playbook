import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

/** Runs the guard the way Claude Code does and returns its hookSpecificOutput (allow when silent). */
export function runHook(project, toolName, toolInput, { env = {}, cwd = project } = {}) {
  const result = spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ session_id: 'test', hook_event_name: 'PreToolUse', cwd, tool_name: toolName, tool_input: toolInput }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: project, AGENT_PLAYBOOK_GUARD: '', ...env },
    encoding: 'utf8',
  });
  if (result.status !== 0) throw new Error(`guard exited with ${result.status}: ${result.stderr}`);
  const output = result.stdout.trim();
  return output ? JSON.parse(output).hookSpecificOutput : { permissionDecision: 'allow' };
}

export const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
