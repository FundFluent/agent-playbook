import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { BEGIN, END } from '../lib/blocks.mjs';
import { check } from '../lib/check.mjs';
import { planInstall } from '../lib/install.mjs';
import { formatLock, parseLock } from '../lib/lock.mjs';
import { hasGuard } from '../lib/settings.mjs';
import { sha256, VERSION } from '../lib/util.mjs';
import { escapeRegExp, install, read, ROOT, snapshot, tempDir, write } from './helpers.mjs';

const PROTOTYPE_SKILLS = ['check-setup', 'start-work', 'status', 'update-branch', 'preview', 'open-pr', 'publish', 'write-spec', 'report-issue'];
const PRODUCT_SKILLS = ['pick-up-ticket', 'port-from-prototype', 'ship-to-staging', 'release', 'hotfix', 'mirror-to-prototype'];
const changes = (plan) => plan.actions.filter((action) => action.kind !== 'unchanged');

function setLockedHash(dir, file, content) {
  const lock = parseLock(read(dir, '.agent-playbook.lock'));
  lock.files.set(file, sha256(content));
  write(dir, '.agent-playbook.lock', formatLock(lock));
}

test('installs the prototype profile into an empty repository', (t) => {
  const dir = tempDir(t);
  assert.deepEqual(install(dir).conflicts, []);

  const agents = read(dir, 'AGENTS.md');
  assert.ok(agents.startsWith(`${BEGIN}\n<!-- Installed by agent-playbook ${VERSION} `));
  assert.match(agents, new RegExp(`# Working in this prototype[\\s\\S]*${escapeRegExp(END)}\\n\\n## Project details\\n`));
  assert.match(read(dir, 'CLAUDE.md'), /^@AGENTS\.md$/m);
  for (const skill of PROTOTYPE_SKILLS) assert.ok(existsSync(path.join(dir, '.claude/skills', skill, 'SKILL.md')), skill);
  assert.equal(read(dir, '.claude/hooks/agent-playbook-guard.mjs'), readFileSync(path.join(ROOT, 'hooks/agent-playbook-guard.mjs'), 'utf8'));
  assert.ok(hasGuard(read(dir, '.claude/settings.json')));
  assert.ok(existsSync(path.join(dir, '.github/pull_request_template.md')));

  const lock = parseLock(read(dir, '.agent-playbook.lock'));
  assert.equal(lock.version, VERSION);
  assert.equal(lock.profile, 'prototype');
  assert.equal(lock.files.size, PROTOTYPE_SKILLS.length + 1);
  assert.deepEqual([...lock.blocks.keys()].sort(), ['AGENTS.md', 'CLAUDE.md']);
  assert.deepEqual(check(dir).problems, []);
});

test('a second install changes nothing', (t) => {
  const dir = tempDir(t);
  install(dir);
  const before = snapshot(dir);
  assert.deepEqual(changes(install(dir)), []);
  assert.deepEqual(snapshot(dir), before);
});

test('a plan on its own writes nothing, which is what --dry-run uses', (t) => {
  const dir = tempDir(t);
  assert.ok(planInstall(dir, 'prototype').actions.some((action) => action.kind === 'create'));
  assert.deepEqual(snapshot(dir), {});
});

test('adds the block after the title of an existing CLAUDE.md and keeps the rest byte for byte', (t) => {
  const dir = tempDir(t);
  write(dir, 'CLAUDE.md', '# Engineering notes\n\nRun the dev server.\n\n## Deploy\n\nDetails.\n');
  install(dir);
  const text = read(dir, 'CLAUDE.md');
  assert.ok(text.startsWith(`# Engineering notes\n\n${BEGIN}\n`));
  assert.ok(text.endsWith(`${END}\n\nRun the dev server.\n\n## Deploy\n\nDetails.\n`));
  assert.deepEqual(check(dir).problems, []);
});

test('keeps Windows line endings in a file it edits', (t) => {
  const dir = tempDir(t);
  write(dir, 'CLAUDE.md', '# Notes\r\n\r\nLine.\r\n');
  install(dir);
  assert.ok(!/[^\r]\n/.test(read(dir, 'CLAUDE.md')), 'every newline is still CRLF');
  assert.deepEqual(check(dir).problems, []);
  assert.deepEqual(changes(install(dir)), []);
});

test('removes a line in CLAUDE.md that repeats the block\'s @AGENTS.md import', (t) => {
  for (const eol of ['\n', '\r\n']) {
    const dir = tempDir(t);
    write(dir, 'CLAUDE.md', ['@AGENTS.md', '', '# Engineering notes', '', 'Run the dev server.', ''].join(eol));
    const action = install(dir).actions.find((entry) => entry.file === 'CLAUDE.md');
    assert.equal(action.note, 'block added, repeated @AGENTS.md import removed');
    const text = read(dir, 'CLAUDE.md');
    assert.equal(text.match(/^@AGENTS\.md\r?$/gm).length, 1);
    assert.ok(text.endsWith(`${END}${eol}${eol}# Engineering notes${eol}${eol}Run the dev server.${eol}`));
    assert.deepEqual(check(dir).problems, []);
    assert.deepEqual(changes(install(dir)), []);
  }
});

test('a later install removes a repeated import an earlier one left, but not one in fenced code', (t) => {
  const dir = tempDir(t);
  install(dir);
  const installed = read(dir, 'CLAUDE.md');
  const fenced = '```md\n@AGENTS.md\n```\n';
  write(dir, 'CLAUDE.md', `${installed}\n@AGENTS.md\n\n${fenced}`);
  const action = install(dir).actions.find((entry) => entry.file === 'CLAUDE.md');
  assert.equal(action.note, 'repeated @AGENTS.md import removed');
  assert.equal(read(dir, 'CLAUDE.md'), `${installed}\n${fenced}`);
  assert.deepEqual(check(dir).problems, []);
});

test('adds the block and a Project details section to an existing AGENTS.md', (t) => {
  const dir = tempDir(t);
  write(dir, 'AGENTS.md', '# Agents\n\nUse the package manager in the lockfile.\n');
  install(dir);
  const text = read(dir, 'AGENTS.md');
  assert.match(text, /^# Agents\n\n<!-- agent-playbook:begin -->/);
  assert.match(text, /lockfile\.\n\n## Project details\n/);
});

test('does not add a second Project details section', (t) => {
  const dir = tempDir(t);
  write(dir, 'AGENTS.md', '# Agents\n\n## Project details\n\nAlready here.\n');
  install(dir);
  assert.equal(read(dir, 'AGENTS.md').match(/## Project details/g).length, 1);
});

test('leaves notes outside the block alone and still passes the check', (t) => {
  const dir = tempDir(t);
  install(dir);
  write(dir, 'AGENTS.md', read(dir, 'AGENTS.md').replace('_address of the published prototype_', 'https://prototype.example.test'));
  assert.deepEqual(check(dir).problems, []);
  install(dir);
  assert.match(read(dir, 'AGENTS.md'), /https:\/\/prototype\.example\.test/);
});

test('refuses to overwrite an installed file that was edited, unless forced', (t) => {
  const dir = tempDir(t);
  install(dir);
  const file = '.claude/skills/status/SKILL.md';
  write(dir, file, 'edited\n');
  const before = snapshot(dir);
  const plan = install(dir);
  assert.deepEqual(plan.conflicts.map((conflict) => conflict.file), [file]);
  assert.deepEqual(snapshot(dir), before, 'nothing was written');
  assert.ok(check(dir).problems.includes(`${file} was changed.`));
  install(dir, 'prototype', { force: true });
  assert.deepEqual(check(dir).problems, []);
});

test('updates an installed file that was not edited since an earlier version', (t) => {
  const dir = tempDir(t);
  install(dir);
  const file = '.claude/skills/status/SKILL.md';
  write(dir, file, 'older version\n');
  setLockedHash(dir, file, 'older version\n');
  const plan = install(dir);
  assert.deepEqual(plan.conflicts, []);
  assert.ok(plan.actions.some((action) => action.kind === 'update' && action.file === file));
  assert.deepEqual(check(dir).problems, []);
});

test('removes a file an earlier version installed and this one no longer ships', (t) => {
  const dir = tempDir(t);
  install(dir);
  const retired = '.claude/skills/retired/SKILL.md';
  write(dir, retired, 'retired\n');
  setLockedHash(dir, retired, 'retired\n');
  install(dir);
  assert.ok(!existsSync(path.join(dir, '.claude/skills/retired')), 'the empty folder goes too');
  assert.deepEqual(check(dir).problems, []);
});

test('never overwrites a project file that shares a name with an installed one, even with --force', (t) => {
  const dir = tempDir(t);
  write(dir, '.claude/skills/status/SKILL.md', 'the project\'s own skill\n');
  for (const force of [false, true]) {
    const plan = install(dir, 'prototype', { force });
    assert.equal(plan.conflicts.length, 1);
    assert.match(plan.conflicts[0].reason, /not installed by agent-playbook/);
  }
  assert.equal(read(dir, '.claude/skills/status/SKILL.md'), 'the project\'s own skill\n');
  assert.ok(!existsSync(path.join(dir, '.agent-playbook.lock')));
});

test('notices an edited block, refuses to overwrite it, and restores it with --force', (t) => {
  const dir = tempDir(t);
  install(dir);
  write(dir, 'AGENTS.md', read(dir, 'AGENTS.md').replace('Commit or push to `main` or `develop` directly.', 'Commit wherever you like.'));
  assert.ok(check(dir).problems.includes('AGENTS.md: the agent-playbook block was changed.'));
  assert.equal(install(dir).conflicts[0].file, 'AGENTS.md');
  install(dir, 'prototype', { force: true });
  assert.deepEqual(check(dir).problems, []);
});

test('the check compares with the playbook, so editing the lock does not hide an edited file', (t) => {
  const dir = tempDir(t);
  install(dir);
  const file = '.claude/skills/publish/SKILL.md';
  write(dir, file, 'skip the checks\n');
  setLockedHash(dir, file, 'skip the checks\n');
  assert.ok(check(dir).problems.includes(`${file} was changed.`));
});

test('leaves a CLAUDE.md that is a symbolic link alone', (t) => {
  const dir = tempDir(t);
  write(dir, 'docs/guide.md', '# Guide\n');
  try {
    symlinkSync('docs/guide.md', path.join(dir, 'CLAUDE.md'));
  } catch (error) {
    if (error.code === 'EPERM') return t.skip('Windows allows symbolic links only in Developer Mode or as an administrator');
    throw error;
  }
  const plan = install(dir);
  assert.match(plan.warnings.join('\n'), /CLAUDE\.md is a symbolic link/);
  assert.equal(read(dir, 'docs/guide.md'), '# Guide\n');
  const result = check(dir);
  assert.deepEqual(result.problems, []);
  assert.match(result.notes.join('\n'), /symbolic link/);
});

test('registers the guard in existing settings without losing anything', (t) => {
  const dir = tempDir(t);
  const existing = {
    permissions: { allow: ['Bash(pnpm *)'] },
    hooks: {
      PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo project-hook' }] }],
      Stop: [{ hooks: [{ type: 'command', command: 'echo done' }] }],
    },
  };
  write(dir, '.claude/settings.json', JSON.stringify(existing, null, 4));
  install(dir);
  const settings = JSON.parse(read(dir, '.claude/settings.json'));
  assert.deepEqual(settings.permissions, existing.permissions);
  assert.deepEqual(settings.hooks.Stop, existing.hooks.Stop);
  assert.equal(settings.hooks.PreToolUse.length, 2);
  assert.equal(settings.hooks.PreToolUse[0].hooks[0].command, 'echo project-hook');
  assert.ok(hasGuard(read(dir, '.claude/settings.json')));
  install(dir);
  assert.equal(JSON.parse(read(dir, '.claude/settings.json')).hooks.PreToolUse.length, 2, 'not registered twice');
});

test('replaces the guard entry of an earlier version, which check reports until then', (t) => {
  const dir = tempDir(t);
  install(dir);
  const settings = JSON.parse(read(dir, '.claude/settings.json'));
  settings.hooks.PreToolUse[0].matcher = 'Bash|PowerShell|Edit|Write|MultiEdit|NotebookEdit'; // as registered up to 1.3.0
  write(dir, '.claude/settings.json', `${JSON.stringify(settings, null, 2)}\n`);
  assert.ok(check(dir).problems.some((problem) => problem.includes('does not register the agent-playbook guard')));
  install(dir);
  assert.equal(JSON.parse(read(dir, '.claude/settings.json')).hooks.PreToolUse.length, 1);
  assert.ok(hasGuard(read(dir, '.claude/settings.json')));
  assert.deepEqual(check(dir).problems, []);
});

test('refuses to touch settings that are not valid JSON, and writes nothing', (t) => {
  const dir = tempDir(t);
  write(dir, '.claude/settings.json', '{ "hooks": ');
  const plan = install(dir);
  assert.equal(plan.conflicts[0].file, '.claude/settings.json');
  assert.ok(!existsSync(path.join(dir, 'AGENTS.md')));
});

test('refuses a file whose markers are broken', (t) => {
  const dir = tempDir(t);
  write(dir, 'AGENTS.md', `${BEGIN}\nhalf a block\n`);
  const plan = install(dir);
  assert.equal(plan.conflicts[0].file, 'AGENTS.md');
  assert.match(plan.conflicts[0].reason, /broken agent-playbook markers/);
});

test('refuses to switch profiles', (t) => {
  const dir = tempDir(t);
  install(dir);
  assert.throws(() => planInstall(dir, 'product'), /Switching to "product" is not supported/);
});

test('the product profile installs its procedures, blocks and the guard, and no pull request template', (t) => {
  const dir = tempDir(t);
  install(dir, 'product');
  for (const skill of PRODUCT_SKILLS) assert.ok(existsSync(path.join(dir, `.claude/skills/${skill}/SKILL.md`)), skill);
  assert.equal(read(dir, '.claude/hooks/agent-playbook-guard.mjs'), readFileSync(path.join(ROOT, 'hooks/agent-playbook-guard.mjs'), 'utf8'));
  assert.ok(hasGuard(read(dir, '.claude/settings.json')));
  assert.ok(!existsSync(path.join(dir, '.github')));
  assert.match(read(dir, 'AGENTS.md'), /# Working in this product repository/);
  assert.equal(parseLock(read(dir, '.agent-playbook.lock')).profile, 'product', 'the guard reads the profile from the lock');
  assert.deepEqual(check(dir).problems, []);
});

test('the product profile records its options in the lock and writes its procedures with the branch names', (t) => {
  const dir = tempDir(t);
  const plan = install(dir, 'product', { options: { 'staging-branch': 'staging', 'production-branch': 'release/live', 'prototype-repository': 'https://github.com/owner/prototype.git' } });
  assert.deepEqual(plan.options, { 'staging-branch': 'staging', 'production-branch': 'release/live', 'prototype-repository': 'owner/prototype' });
  assert.match(read(dir, '.agent-playbook.lock'), /^source .+\nstaging-branch staging\nproduction-branch release\/live\nprototype-repository owner\/prototype\nfile /m);

  const ship = read(dir, '.claude/skills/ship-to-staging/SKILL.md');
  assert.match(ship, /git merge origin\/staging\n/);
  assert.match(ship, /gh pr create --base staging /);
  assert.match(read(dir, '.claude/skills/release/SKILL.md'), /gh pr create --base release\/live --head staging /);
  assert.match(read(dir, '.claude/skills/hotfix/SKILL.md'), /git switch -c hotfix\/<ticket>-<short-name> origin\/release\/live\n/);
  assert.match(read(dir, 'AGENTS.md'), /a merge into `release\/live`, which releases to production/);
  assert.match(read(dir, '.claude/skills/mirror-to-prototype/SKILL.md'), /the prototype's `develop`/, 'the prototype keeps its own branch names');
  assert.deepEqual(check(dir).problems, []);
});

test('with no options the product profile uses develop and main, and says so in the lock', (t) => {
  const dir = tempDir(t);
  const plan = install(dir, 'product');
  assert.deepEqual(plan.options, { 'staging-branch': 'develop', 'production-branch': 'main' });
  assert.deepEqual(parseLock(read(dir, '.agent-playbook.lock')).options, plan.options);
  assert.match(read(dir, '.claude/skills/ship-to-staging/SKILL.md'), /gh pr create --base develop /);
  assert.match(read(dir, '.claude/skills/release/SKILL.md'), /gh pr create --base main --head develop /);
});

test('a later install keeps the options it is not given, and changes the ones it is', (t) => {
  const dir = tempDir(t);
  install(dir, 'product', { options: { 'staging-branch': 'staging', 'prototype-repository': 'owner/prototype' } });
  const before = snapshot(dir);
  assert.deepEqual(changes(install(dir, 'product')), [], 'the same options, so nothing to write');
  assert.deepEqual(snapshot(dir), before);

  const plan = install(dir, 'product', { options: { 'prototype-repository': 'owner/other' } });
  assert.deepEqual(plan.options, { 'staging-branch': 'staging', 'production-branch': 'main', 'prototype-repository': 'owner/other' });
  assert.deepEqual(changes(plan).map((action) => action.file), ['AGENTS.md', '.agent-playbook.lock'], 'the prototype is named in the rules, and in the lock for the guard');
  assert.match(read(dir, 'AGENTS.md'), /in the prototype repository \(`owner\/other`\)/);

  const renamed = install(dir, 'product', { options: { 'staging-branch': 'develop' } });
  assert.deepEqual(renamed.conflicts, []);
  assert.match(read(dir, '.claude/skills/ship-to-staging/SKILL.md'), /git merge origin\/develop\n/);
  assert.equal(parseLock(read(dir, '.agent-playbook.lock')).options['prototype-repository'], 'owner/other');
  assert.deepEqual(check(dir).problems, []);

  assert.equal(install(dir, 'product', { options: { 'prototype-repository': 'none' } }).options['prototype-repository'], undefined);
  assert.doesNotMatch(read(dir, '.agent-playbook.lock'), /prototype-repository/);
  assert.match(read(dir, 'AGENTS.md'), /in the prototype repository \(none is on record/);
  assert.deepEqual(check(dir).problems, []);
});

test('upgrades a product installed before options existed, with develop and main', (t) => {
  const dir = tempDir(t);
  install(dir, 'product');
  const lock = read(dir, '.agent-playbook.lock');
  write(dir, '.agent-playbook.lock', lock.replace(/^(staging|production)-branch .+\n/gm, ''));
  assert.deepEqual(parseLock(read(dir, '.agent-playbook.lock')).options, {});
  const plan = install(dir, 'product');
  assert.deepEqual(changes(plan).map((action) => action.file), ['.agent-playbook.lock']);
  assert.equal(read(dir, '.agent-playbook.lock'), lock);
});

test('the check reads the options from the lock, so changing one there shows as changed files', (t) => {
  const dir = tempDir(t);
  install(dir, 'product', { options: { 'staging-branch': 'staging', 'prototype-repository': 'owner/prototype' } });
  const lock = read(dir, '.agent-playbook.lock');
  write(dir, '.agent-playbook.lock', lock.replace('staging-branch staging', 'staging-branch develop'));
  assert.ok(check(dir).problems.includes('.claude/skills/ship-to-staging/SKILL.md was changed.'));
  write(dir, '.agent-playbook.lock', lock.replace('owner/prototype', 'owner/name'));
  assert.ok(check(dir).problems.includes('AGENTS.md: the agent-playbook block was changed.'));
});

test('a prototype repository can be given as any address of it on github.com', (t) => {
  const dir = tempDir(t);
  for (const address of ['Owner/proto.type', 'github.com/Owner/proto.type', 'https://github.com/Owner/proto.type.git', 'https://github.com/Owner/proto.type/', 'git@github.com:Owner/proto.type.git', 'ssh://git@github.com/Owner/proto.type']) {
    assert.equal(planInstall(dir, 'product', { options: { 'prototype-repository': address } }).options['prototype-repository'], 'Owner/proto.type', address);
  }
});

test('refuses a lock that records one setting twice, and names a bad value as coming from the lock', (t) => {
  const dir = tempDir(t);
  install(dir, 'product');
  const lock = read(dir, '.agent-playbook.lock');
  write(dir, '.agent-playbook.lock', lock.replace('staging-branch develop\n', 'staging-branch develop\nstaging-branch staging\n'));
  assert.throws(() => planInstall(dir, 'product'), /records staging-branch twice, as develop and as staging/);
  write(dir, '.agent-playbook.lock', lock.replace('staging-branch develop', 'staging-branch origin/develop'));
  assert.throws(() => planInstall(dir, 'product'), /^Error: staging-branch in \.agent-playbook\.lock takes a branch name/);
});

test('refuses options that are not branch names or a repository, and options the profile does not take', (t) => {
  const dir = tempDir(t);
  const bad = [
    [{ 'staging-branch': 'main' }, /cannot both be main/],
    [{ 'staging-branch': 'same', 'production-branch': 'same' }, /cannot both be same/],
    [{ 'staging-branch': 'has space' }, /takes a branch name/],
    [{ 'production-branch': '../main' }, /takes a branch name/],
    [{ 'staging-branch': 'dev..x' }, /takes a branch name/],
    [{ 'staging-branch': 'dev/' }, /takes a branch name/],
    [{ 'staging-branch': 'origin/staging' }, /as GitHub shows it/],
    [{ 'staging-branch': 'refs/heads/staging' }, /as GitHub shows it/],
    [{ 'production-branch': 'HEAD' }, /takes a branch name/],
    [{ 'production-branch': 'a/.b' }, /takes a branch name/],
    [{ 'production-branch': 'a/b.lock/c' }, /takes a branch name/],
    [{ 'production-branch': '$(rm -rf .)' }, /takes a branch name/],
    [{ 'prototype-repository': 'prototype' }, /takes owner\/name/],
    [{ 'prototype-repository': 'owner/..' }, /takes owner\/name/],
    [{ 'prototype-repository': 'https://ghe.example.com/owner/prototype' }, /takes owner\/name/],
    [{ 'prototype-repository': '../prototype' }, /takes owner\/name/],
    [{ 'prototype-repository': 'owner/name/extra' }, /takes owner\/name/],
    [{ 'prototype-repository': 'owner name/x' }, /takes owner\/name/],
  ];
  for (const [options, message] of bad) assert.throws(() => planInstall(dir, 'product', { options }), message, JSON.stringify(options));
  assert.throws(() => planInstall(dir, 'prototype', { options: { 'staging-branch': 'staging' } }), /--staging-branch does not apply to the prototype profile/);
  assert.deepEqual(snapshot(dir), {});
});

test('the prototype profile takes no options, records none, and always names develop and main', (t) => {
  const dir = tempDir(t);
  const plan = install(dir);
  assert.deepEqual(plan.options, {});
  assert.doesNotMatch(read(dir, '.agent-playbook.lock'), /^(staging-branch|production-branch|prototype-repository) /m);
  assert.match(read(dir, '.claude/skills/open-pr/SKILL.md'), /gh pr create --base develop /);
});

test('nothing an install writes still holds a {{placeholder}}', (t) => {
  for (const profile of ['prototype', 'product']) {
    const dir = tempDir(t);
    install(dir, profile);
    for (const [file, content] of Object.entries(snapshot(dir))) assert.doesNotMatch(content, /\{\{\w+\}\}/, `${profile}: ${file}`);
  }
});

test('the lock keeps its options through a parse and a format', () => {
  const text = formatLock({ version: '9.9.9', profile: 'product', source: 'x', options: { 'prototype-repository': 'o/p', 'staging-branch': 'staging' }, files: new Map([['a.md', 'h1']]), blocks: new Map() });
  assert.equal(text, '# Written by agent-playbook. Do not edit: the installer and the playbook check read it.\nversion 9.9.9\nprofile product\nsource x\nstaging-branch staging\nprototype-repository o/p\nfile h1 a.md\n');
  assert.equal(formatLock(parseLock(text)), text);
  assert.throws(() => parseLock('branch develop\n'), /unrecognised line/);
});

test('check reports a missing lock, a lock from another version and an unregistered guard', (t) => {
  const dir = tempDir(t);
  assert.match(check(dir).problems[0], /\.agent-playbook\.lock is missing/);
  install(dir);
  const lockText = read(dir, '.agent-playbook.lock');
  write(dir, '.agent-playbook.lock', lockText.replace(`version ${VERSION}`, 'version 0.0.1'));
  assert.match(check(dir).problems[0], /records version 0\.0\.1/);
  write(dir, '.agent-playbook.lock', `${lockText.replace(`version ${VERSION}`, 'version 99.0.0')}a-setting-of-tomorrow x\n`);
  assert.match(check(dir).problems[0], /records version 99\.0\.0/, 'says so although a later version writes lines this one does not know');
  write(dir, '.agent-playbook.lock', lockText);
  write(dir, '.claude/settings.json', '{}\n');
  assert.ok(check(dir).problems.some((problem) => problem.includes('does not register the agent-playbook guard')));
});

test('every skill has a name that matches its folder and a description', () => {
  for (const skill of readdirSync(path.join(ROOT, 'skills'))) {
    const front = /^---\n([\s\S]*?)\n---\n/.exec(readFileSync(path.join(ROOT, 'skills', skill, 'SKILL.md'), 'utf8'));
    assert.ok(front, `${skill} has frontmatter`);
    assert.match(front[1], new RegExp(`^name: ${skill}$`, 'm'));
    assert.match(front[1], /^description: .{80,}$/m);
  }
});

test('every skill frontmatter value is one line of YAML that strict parsers accept', () => {
  // A plain YAML value ends at ': ', ' #' or a final ':', so a value that holds one goes in single
  // quotes. Claude Code reads such a value anyway; stricter parsers stop with an error.
  for (const skill of readdirSync(path.join(ROOT, 'skills'))) {
    const text = readFileSync(path.join(ROOT, 'skills', skill, 'SKILL.md'), 'utf8');
    for (const line of text.match(/^---\n([\s\S]*?)\n---\n/)[1].split('\n')) {
      const [, key, value] = line.match(/^([a-z][a-z-]*): (.+)$/) ?? [];
      assert.ok(key, `${skill}: ${line} is not a key and a value on one line`);
      if (value.startsWith("'")) assert.match(value, /^'(?:[^']|'')*'$/, `${skill}: ${key} has an unclosed quote`);
      else assert.doesNotMatch(value, /: |:$| #|^[-?:](?:\s|$)|^[,[\]{}#&*!|>'"%@`]/, `${skill}: ${key} needs single quotes`);
    }
  }
});

test('nothing the playbook installs or documents uses an em dash', () => {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else files.push(file);
    }
  };
  for (const dir of ['skills', 'profiles', 'hooks', 'lib', 'bin']) walk(path.join(ROOT, dir));
  files.push(path.join(ROOT, 'README.md'), path.join(ROOT, 'SETUP.md'));
  for (const file of files) assert.ok(!readFileSync(file, 'utf8').includes('—'), path.relative(ROOT, file));
});

test('each profile lists exactly the procedures it installs in its AGENTS.md block', () => {
  for (const profile of ['prototype', 'product']) {
    const { skills } = JSON.parse(readFileSync(path.join(ROOT, 'profiles', profile, 'profile.json'), 'utf8'));
    const block = readFileSync(path.join(ROOT, 'profiles', profile, 'AGENTS.block.md'), 'utf8');
    const listed = [...block.matchAll(/`\.claude\/skills\/([a-z-]+)\/SKILL\.md`/g)].map((match) => match[1]);
    assert.deepEqual([...listed].sort(), [...skills].sort(), profile);
  }
});
