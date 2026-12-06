import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';

import { main } from '../lib/cli.mjs';
import { VERSION } from '../lib/util.mjs';
import { initRepo, ROOT, snapshot, tempDir, write } from './helpers.mjs';

async function cli(args, cwd) {
  const out = [];
  const err = [];
  const code = await main(args, { cwd, out: (line) => out.push(line), err: (line) => err.push(line) });
  return { code, out: out.join('\n'), err: err.join('\n') };
}

test('the bin script prints the version', () => {
  const result = spawnSync(process.execPath, [path.join(ROOT, 'bin/agent-playbook.mjs'), '--version'], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), VERSION);
});

test('install --dry-run lists the changes and writes nothing', async (t) => {
  const dir = initRepo(tempDir(t));
  const result = await cli(['install', 'prototype', '--dry-run'], dir);
  assert.equal(result.code, 0, result.err);
  assert.match(result.out, /create  AGENTS\.md/);
  assert.match(result.out, /Dry run: nothing was written/);
  assert.deepEqual(snapshot(dir), {});
});

test('install, then check, from the command line', async (t) => {
  const dir = initRepo(tempDir(t));
  const installed = await cli(['install', 'prototype'], dir);
  assert.equal(installed.code, 0, installed.err);
  assert.match(installed.out, /Fill in the Project details section/);

  const clean = await cli(['check'], dir);
  assert.equal(clean.code, 0, clean.err);
  assert.match(clean.out, /is intact/);

  write(dir, '.claude/skills/status/SKILL.md', 'edited\n');
  const dirty = await cli(['check'], dir);
  assert.equal(dirty.code, 1);
  assert.match(dirty.err, /status\/SKILL\.md was changed/);
  assert.match(dirty.err, /install prototype --force/);

  const refused = await cli(['install', 'prototype'], dir);
  assert.equal(refused.code, 1);
  assert.match(refused.err, /Nothing was changed/);
});

test('refuses to install into a subfolder of a repository', async (t) => {
  const dir = initRepo(tempDir(t));
  write(dir, 'apps/web/page.txt', 'x\n');
  const result = await cli(['install', 'prototype'], path.join(dir, 'apps/web'));
  assert.equal(result.code, 2);
  assert.match(result.err, /Run install from the repository root/);
});

test('rejects unknown commands, options and profiles with exit code 2', async () => {
  for (const args of [[], ['frobnicate'], ['install'], ['install', 'nope'], ['check', '--frob'], ['deploy-guard', '--since']]) {
    assert.equal((await cli(args, ROOT)).code, 2, args.join(' '));
  }
});
