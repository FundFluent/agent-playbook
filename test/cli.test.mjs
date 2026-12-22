import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';

import { main } from '../lib/cli.mjs';
import { isNewer, newestTag } from '../lib/latest.mjs';
import { VERSION } from '../lib/util.mjs';
import { git, initRepo, read, ROOT, snapshot, tempDir, write } from './helpers.mjs';

/** Runs the command line in this process. `latest` stands in for the look at GitHub, so no test reaches the network. */
async function cli(args, cwd, { latest = () => null } = {}) {
  const out = [];
  const err = [];
  const code = await main(args, { cwd, out: (line) => out.push(line), err: (line) => err.push(line), latest });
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
  assert.doesNotMatch(installed.out, /options:|prototype repository/, 'a prototype has no options to report');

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

test('install product takes its options from the command line and reports them', async (t) => {
  const dir = initRepo(tempDir(t));
  const installed = await cli(['install', 'product', '--staging-branch', 'staging', '--prototype-repository', 'owner/prototype'], dir);
  assert.equal(installed.code, 0, installed.err);
  assert.match(installed.out, /options: staging-branch staging, production-branch main, prototype-repository owner\/prototype/);
  assert.doesNotMatch(installed.out, /no prototype repository is recorded/);
  assert.match(read(dir, '.agent-playbook.lock'), /^staging-branch staging$/m);

  const again = await cli(['install', 'product', '--dry-run'], dir);
  assert.match(again.out, /options: staging-branch staging, production-branch main, prototype-repository owner\/prototype/, 'kept without being given again');
  assert.equal((await cli(['check'], dir)).code, 0);

  const plain = await cli(['install', 'product', '--dry-run'], initRepo(tempDir(t)));
  assert.match(plain.out, /options: staging-branch develop, production-branch main\n/);
  assert.match(plain.out, /no prototype repository is recorded.*--prototype-repository <owner\/name>/);
});

test('options also take their value after an equals sign', async (t) => {
  const dir = initRepo(tempDir(t));
  const result = await cli(['install', 'product', '--staging-branch=staging', '--prototype-repository=owner/prototype', '--dry-run'], dir);
  assert.match(result.out, /options: staging-branch staging, production-branch main, prototype-repository owner\/prototype/, result.err);
  for (const args of [['install', 'product', '--staging-branch='], ['install', 'product', '--force=yes'], ['install', 'product', '--staging=x']]) {
    assert.equal((await cli(args, dir)).code, 2, args.join(' '));
  }
});

test('refuses the product itself as its prototype repository', async (t) => {
  const dir = initRepo(tempDir(t));
  git(dir, 'remote', 'add', 'origin', 'git@github.com:Owner/Name.git');
  const refused = await cli(['install', 'product', '--prototype-repository', 'owner/name'], dir);
  assert.equal(refused.code, 2);
  assert.match(refused.err, /owner\/name is this repository itself/);
  assert.deepEqual(snapshot(dir), {});
  assert.equal((await cli(['install', 'product', '--prototype-repository', 'owner/prototype'], dir)).code, 0);
});

test('refuses to install into a subfolder of a repository', async (t) => {
  const dir = initRepo(tempDir(t));
  write(dir, 'apps/web/page.txt', 'x\n');
  const result = await cli(['install', 'prototype'], path.join(dir, 'apps/web'));
  assert.equal(result.code, 2);
  assert.match(result.err, /Run install from the repository root/);
});

test('rejects unknown commands, options and profiles with exit code 2', async (t) => {
  for (const args of [[], ['frobnicate'], ['install'], ['install', 'nope'], ['check', '--frob'], ['deploy-guard', '--since']]) {
    assert.equal((await cli(args, ROOT)).code, 2, args.join(' '));
  }
  const dir = initRepo(tempDir(t));
  for (const args of [
    ['install', 'product', '--staging-branch'], ['install', 'product', '--staging-branch', '--force'], ['install', 'product', '--staging-branch', 'main'],
    ['install', 'product', '--prototype-repository', 'prototype'], ['install', 'prototype', '--staging-branch', 'staging'], ['check', '--staging-branch', 'staging'],
  ]) {
    assert.equal((await cli(args, dir)).code, 2, args.join(' '));
  }
  assert.deepEqual(snapshot(dir), {}, 'a refused install writes nothing');
});

test('check says when a later release is out, and its result stays the same', async (t) => {
  const dir = initRepo(tempDir(t));
  await cli(['install', 'product', '--staging-branch', 'staging'], dir);
  const inActions = process.env.GITHUB_ACTIONS;
  t.after(() => {
    if (inActions === undefined) delete process.env.GITHUB_ACTIONS;
    else process.env.GITHUB_ACTIONS = inActions;
  });

  process.env.GITHUB_ACTIONS = '';
  const behind = await cli(['check'], dir, { latest: () => '99.0.0' });
  assert.equal(behind.code, 0);
  assert.match(behind.out, new RegExp(`is intact\\.\\n  note: agent-playbook 99\\.0\\.0 is out, and this repository has ${VERSION.replaceAll('.', '\\.')}\\. .*#v99\\.0\\.0 install product$`));
  for (const latest of [() => VERSION, () => '0.0.1', () => null, () => 'next']) {
    assert.doesNotMatch((await cli(['check'], dir, { latest })).out, /is out/, String(latest()));
  }

  process.env.GITHUB_ACTIONS = 'true';
  assert.match((await cli(['check'], dir, { latest: () => '99.0.0' })).out, /\n::notice title=agent-playbook 99\.0\.0 is available::agent-playbook 99\.0\.0 is out/);

  write(dir, '.claude/skills/release/SKILL.md', 'edited\n');
  const dirty = await cli(['check'], dir, { latest: () => '99.0.0' });
  assert.equal(dirty.code, 1, 'the notice does not turn a failed check into a passed one');
  assert.match(dirty.out, /99\.0\.0 is out/);
});

test('check looks for a later release only when it ran from the version the lock names', async (t) => {
  const dir = initRepo(tempDir(t));
  await cli(['install', 'prototype'], dir);
  write(dir, '.agent-playbook.lock', read(dir, '.agent-playbook.lock').replace(`version ${VERSION}`, 'version 0.0.1'));
  let looked = false;
  const result = await cli(['check'], dir, { latest: () => { looked = true; return '99.0.0'; } });
  assert.equal(result.code, 1);
  assert.equal(looked, false);
});

test('finds the newest release among the tags, comparing versions by number', () => {
  const refs = ['aaa\trefs/tags/v1.9.0', 'bbb\trefs/tags/v1.10.0', 'ccc\trefs/tags/v1.2.3-rc1', 'ddd\trefs/tags/nightly', 'eee\trefs/tags/v0.99.99', ''].join('\n');
  assert.equal(newestTag(refs), '1.10.0');
  assert.equal(newestTag(''), null);
  assert.equal(newestTag('aaa\trefs/tags/nightly\n'), null);
  for (const [a, b] of [['1.10.0', '1.9.9'], ['2.0.0', '1.99.99'], ['1.6.1', '1.6.0'], ['v1.6.1', '1.6.0']]) {
    assert.ok(isNewer(a, b), `${a} is later than ${b}`);
    assert.ok(!isNewer(b, a), `${b} is not later than ${a}`);
  }
  for (const [a, b] of [['1.6.0', '1.6.0'], ['next', '1.0.0'], ['1.0.0', 'next'], ['1.6', '1.5.0']]) assert.ok(!isNewer(a, b), `${a} against ${b}`);
});
