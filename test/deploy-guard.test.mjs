import assert from 'node:assert/strict';
import { chmodSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { before, test } from 'node:test';

import { deployGuard } from '../lib/deploy-guard.mjs';
import { git, initRepo, tempDir, write } from './helpers.mjs';

// The deploy guard runs on GitHub's Linux runners, and Windows cannot run the gh stand-in below by name.
const skip = process.platform === 'win32' && 'the deploy guard runs on Linux CI runners';

// Stands in for the GitHub CLI. The env vars say which commits came from merged pull requests.
const STUB_GH = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (process.env.STUB_LOG) require('fs').appendFileSync(process.env.STUB_LOG, JSON.stringify(args) + '\\n');
const shas = (name) => (process.env[name] || '').split(',').filter(Boolean);
if (args[0] === 'run' && args[1] === 'list') {
  process.stdout.write(JSON.stringify(process.env.STUB_LAST_DEPLOY ? [{ headSha: process.env.STUB_LAST_DEPLOY }] : []));
} else if (args[0] === 'api') {
  const sha = (/commits\\/([0-9a-f]+)\\/pulls/.exec(args[1]) || [])[1];
  const pulls = [];
  if (shas('STUB_MERGED').includes(sha)) pulls.push({ number: 7, merged_at: '2026-12-01T00:00:00Z', base: { ref: 'main' } });
  if (shas('STUB_MERGED_DEVELOP').includes(sha)) pulls.push({ number: 8, merged_at: '2026-12-01T00:00:00Z', base: { ref: 'develop' } });
  if (shas('STUB_OPEN').includes(sha)) pulls.push({ number: 9, merged_at: null, base: { ref: 'main' } });
  process.stdout.write(JSON.stringify(pulls));
} else {
  process.stderr.write('unexpected gh call: ' + args.join(' '));
  process.exit(1);
}
`;

let repo;
let firstDeploy;
let publishOne;
let directPush;
let publishTwo;
let stubDir;

function commit(file, message) {
  write(repo, file, `${message}\n`);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', message);
  return git(repo, 'rev-parse', 'HEAD');
}

function merge(message) {
  git(repo, 'switch', '-q', 'main');
  git(repo, 'merge', '-q', '--no-ff', '-m', message, 'develop');
  return git(repo, 'rev-parse', 'HEAD');
}

before(() => {
  // main: first deploy -> publish one (merge) -> direct push -> publish two (merge)
  repo = initRepo(tempDir());
  firstDeploy = commit('a.txt', '[TEST] first deploy');
  git(repo, 'switch', '-q', '-c', 'develop');
  commit('b.txt', '[TEST] feature one');
  publishOne = merge('[TEST] publish one');
  directPush = commit('c.txt', '[TEST] direct push');
  git(repo, 'switch', '-q', 'develop');
  commit('d.txt', '[TEST] feature two');
  publishTwo = merge('[TEST] publish two');

  stubDir = tempDir();
  write(stubDir, 'gh', STUB_GH);
  chmodSync(path.join(stubDir, 'gh'), 0o755);
});

async function guard(env, options = {}) {
  const lines = [];
  const code = await deployGuard({
    cwd: repo,
    retryDelayMs: 0,
    log: (line) => lines.push(line),
    env: {
      ...process.env,
      PATH: `${stubDir}${path.delimiter}${process.env.PATH}`,
      GITHUB_REPOSITORY: 'owner/name',
      GITHUB_WORKFLOW_REF: 'owner/name/.github/workflows/deploy.yml@refs/heads/main',
      ...env,
    },
    ...options,
  });
  return { code, output: lines.join('\n') };
}

test('passes when every commit since the last deploy came from a merged pull request', { skip }, async () => {
  const { code, output } = await guard({ STUB_LAST_DEPLOY: directPush, STUB_MERGED: publishTwo });
  assert.equal(code, 0, output);
});

test('fails on a direct push that a later publish carried along', { skip }, async () => {
  const { code, output } = await guard({ STUB_LAST_DEPLOY: firstDeploy, STUB_MERGED: `${publishOne},${publishTwo}` });
  assert.equal(code, 1);
  assert.match(output, new RegExp(`FAIL  ${directPush.slice(0, 7)}  \\[TEST\\] direct push`));
  assert.match(output, new RegExp(`ok    ${publishTwo.slice(0, 7)}`));
  assert.doesNotMatch(output, /feature one/, 'commits inside a merged pull request are not walked');
});

test('does not accept a pull request merged into another branch, or one still open', { skip }, async () => {
  assert.equal((await guard({ STUB_LAST_DEPLOY: directPush, STUB_MERGED_DEVELOP: publishTwo })).code, 1);
  assert.equal((await guard({ STUB_LAST_DEPLOY: directPush, STUB_OPEN: publishTwo })).code, 1);
});

test('passes when nothing is new since the last deploy', { skip }, async () => {
  const { code, output } = await guard({ STUB_LAST_DEPLOY: publishTwo });
  assert.equal(code, 0);
  assert.match(output, /0 commit\(s\)/);
});

test('checks only HEAD when there was no earlier deploy', { skip }, async () => {
  const { code, output } = await guard({ STUB_MERGED: publishTwo });
  assert.equal(code, 0);
  assert.match(output, /only HEAD is checked/);
});

test('fails when the last deploy is no longer in the history', { skip }, async () => {
  git(repo, 'switch', '-q', '--orphan', 'elsewhere');
  const stray = commit('e.txt', '[TEST] unrelated history');
  git(repo, 'switch', '-q', 'main');
  const { code, output } = await guard({ STUB_LAST_DEPLOY: stray, STUB_MERGED: publishTwo });
  assert.equal(code, 1);
  assert.match(output, /history of main was rewritten/);
});

test('looks up the last deploy of the workflow that runs it, unless --since is given', { skip }, async () => {
  const lookup = path.join(tempDir(), 'gh.log');
  await guard({ STUB_LAST_DEPLOY: directPush, STUB_MERGED: publishTwo, STUB_LOG: lookup });
  const [first] = readFileSync(lookup, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(first.slice(0, 8), ['run', 'list', '--repo', 'owner/name', '--workflow', 'deploy.yml', '--branch', 'main']);

  const pinned = path.join(tempDir(), 'gh.log');
  const { code } = await guard({ STUB_LAST_DEPLOY: firstDeploy, STUB_MERGED: publishTwo, STUB_LOG: pinned }, { since: directPush });
  assert.equal(code, 0);
  assert.ok(!readFileSync(pinned, 'utf8').includes('"run"'));
});

test('needs GITHUB_REPOSITORY', { skip }, async () => {
  await assert.rejects(guard({ GITHUB_REPOSITORY: '' }), /GITHUB_REPOSITORY is not set/);
});
