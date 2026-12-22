// Merging pull requests: which ones go ahead, which the user is asked about, and which commands the guard
// sends back to be written more clearly. The one that must never slip through is a merge into the
// product's production branch.
import assert from 'node:assert/strict';
import { chmodSync, symlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { before, describe, test } from 'node:test';

import { clone, fakeGh, git, install, NO_FAKE_GH, productRepository, read, recorded, runHook, runHooks, tempDir, write } from './helpers.mjs';

/** Checks the decision for each command, several at a time, and reports every command that is off. */
async function expect(project, expected, commands, { env, tool = 'Bash' } = {}) {
  const results = await runHooks(project, tool, commands.map((command) => ({ command })), { env });
  assert.deepEqual(commands.map((command, i) => [results[i].permissionDecision, command]), commands.map((command) => [expected, command]));
  return results;
}

describe('in the prototype', () => {
  let project; // github.com/owner/prototype
  let outside; // github.com/other/product
  before(() => {
    project = clone({ origin: 'https://github.com/owner/prototype.git' });
    install(project);
    outside = clone({ origin: 'git@github.com:other/product.git' });
  });

  test('its own pull requests merge without a question, into develop or main, however the repository is named', async () => {
    const second = clone({ origin: 'git@github.com:Owner/Prototype.git' });
    await expect(project, 'allow', [
      'gh pr merge 12 --merge', 'gh pr merge', 'gh pr merge feature/x --merge -d', 'gh -R owner/prototype pr merge 12', 'gh pr merge 12 --repo=Owner/Prototype',
      'gh pr merge 12 -R github.com/owner/prototype', 'gh pr merge 12 -sdR owner/prototype', 'gh pr merge 12 --repo https://github.com/owner/prototype.git',
      'gh pr merge https://github.com/owner/prototype/pull/12', 'gh pr merge -- 12', 'gh api -X PUT repos/owner/prototype/pulls/12/merge',
      'gh api -X PUT /repos/{owner}/{repo}/pulls/12/merge', 'gh api -XPUT repos/:owner/:repo/pulls/12/merge', 'gh api repos/owner/prototype/pulls/12/merge',
      'GH_REPO=owner/prototype gh pr merge 12', 'export GH_REPO=owner/prototype && gh pr merge 12', 'bash -c "gh pr merge 12"', 'timeout 60 gh pr merge 12 --merge',
      `cd '${second}' && gh pr merge 12`, 'gh pr merge 12 --merge 2>&1 | tail -5', 'if gh pr checks 12; then gh pr merge 12 --merge; fi', 'gh pr merge --help',
    ]);
    await expect(project, 'allow', ["$env:GH_REPO = 'owner/prototype'; gh pr merge 12", 'gh pr merge 12 --merge', 'gh pr merge 12 --merge | Out-Null'], { tool: 'PowerShell' });
  });

  test('a pull request in another repository is asked about, since that could be the product', async () => {
    await expect(project, 'ask', [
      'gh -R other/product pr merge 12', 'gh pr merge 12 --repo other/product', 'gh pr merge 12 -sdR other/product', 'gh pr merge https://github.com/other/product/pull/12',
      'gh pr merge https://github.com/other/product/pull/12 --repo owner/prototype', 'gh pr merge -- https://github.com/other/product/pull/12',
      'gh api -X PUT repos/other/product/pulls/12/merge', 'GH_REPO=other/product gh pr merge 12', 'env GH_REPO=other/product gh pr merge 12',
      'export GH_REPO=other/product; gh pr merge 12', 'GH_REPO=other/product gh api -X PUT repos/{owner}/{repo}/pulls/12/merge',
      'bash -c "GH_REPO=other/product gh pr merge 12"', 'export GH_REPO=other/product; bash -c "gh pr merge 12"', `cd '${outside}' && gh pr merge 12`,
      'gh pr merge 12 --admin --merge', 'gh pr merge 12 --an-option-of-tomorrow',
    ]);
    await expect(project, 'ask', ["$env:GH_REPO = 'other/product'; gh pr merge 12", "$env:GH_REPO='other/product'; gh pr merge 12", '$env:GH_REPO ="other/product"\ngh pr merge 12', `Set-Location '${outside}'; gh pr merge 12`], { tool: 'PowerShell' });
    await expect(project, 'ask', ['gh pr merge 12'], { env: { GH_REPO: 'other/product' } });
  });

  test('a repository of the same name on another host is not the prototype', async () => {
    await expect(project, 'ask', ['gh pr merge https://ghe.example.com/owner/prototype/pull/12', 'gh pr merge 12 -R ghe.example.com/owner/prototype', 'GH_REPO=ghe.example.com/owner/prototype gh pr merge 12']);
    await expect(project, 'deny', ['GH_HOST=ghe.example.com gh pr merge 12 -R owner/prototype', 'gh api --hostname ghe.example.com -X PUT repos/owner/prototype/pulls/12/merge']);
    await expect(project, 'allow', ['GH_HOST=github.com gh pr merge 12']);
  });

  test('a command that leaves open which pull request it merges goes back to the agent, with the way to write it', async () => {
    const [{ permissionDecisionReason }] = await expect(project, 'deny', [
      'gh pr merge "$URL" --merge', 'gh pr merge $(cat number) --merge', 'gh pr merge 12 --repo "$REPO"', 'gh pr merge 12 -R owner/prototype -R other/product', 'gh pr merge 12 13',
      'gh api -X PUT /pulls/12/merge', 'gh api -X PUT repos/{owner}/product/pulls/12/merge', "gh api graphql -f query='mutation { mergePullRequest(input: {pullRequestId: \"x\"}) { clientMutationId } }'",
      'GH_REPO=other/product; gh pr merge 12', 'declare -x GH_REPO=other/product; gh pr merge 12', 'typeset -x GH_REPO=other/product; gh pr merge 12', 'read -r GH_REPO < repo.txt; gh pr merge 12',
      'export GH_REPO="$REPO"; gh pr merge 12', `pushd '${outside}' && gh pr merge 12`, 'GIT_DIR=/somewhere/else/.git gh pr merge 12', 'cd "$DIR" && gh pr merge 12', 'cd - && gh pr merge 12',
      'source ./env.sh; gh pr merge 12', 'eval "$(cat env.sh)"; gh pr merge 12', 'git remote set-url origin git@github.com:other/product.git && gh pr merge 12', 'gh repo set-default other/product && gh pr merge 12',
    ]);
    assert.match(permissionDecisionReason, /web address of the pull request written out: gh pr merge https:\/\/github\.com\//);
    await expect(project, 'deny', [
      "${env:GH_REPO} = 'other/product'; gh pr merge 12", "Set-Item Env:GH_REPO other/product; gh pr merge 12", "[Environment]::SetEnvironmentVariable('GH_REPO', 'other/product'); gh pr merge 12",
      '$env:GH_REPO = (Get-Content repo.txt); gh pr merge 12', '$env:GH_REPO = $repo; gh pr merge 12', 'cmd /c "set GH_REPO=other/product&& gh pr merge 12"', 'gh pr merge (Get-Content number)',
      `Push-Location '${outside}'; gh pr merge 12`, '. .\\env.ps1; gh pr merge 12',
    ], { tool: 'PowerShell' });
  });

  test('written with the web address, a merge is clear whatever the shell holds', async () => {
    for (const before of ['GH_REPO=x;', 'cd "$DIR";', 'export GH_HOST=ghe.example.com;', 'source ./env.sh;', 'sudo']) {
      await expect(project, 'allow', [`${before} gh pr merge https://github.com/owner/prototype/pull/12 --merge`]);
      await expect(project, 'ask', [`${before} gh pr merge https://github.com/other/product/pull/12 --merge`]);
    }
  });

  test('reads GH_REPO as the command line leaves it', async () => {
    await expect(project, 'allow', [
      'GH_REPO=other/product gh pr view 12; gh pr merge 12', 'export GH_REPO=other/product; unset GH_REPO; gh pr merge 12', 'export GH_REPO=other/product; GH_REPO= gh pr merge 12',
      'export GH_REPO=other/product; gh pr merge 12 --repo owner/prototype', '(export GH_REPO=other/product; gh pr view 12); gh pr merge 12', 'echo "$(export GH_REPO=other/product; gh pr view 12)"; gh pr merge 12',
    ]);
    await expect(project, 'allow', ['unset GH_REPO; gh pr merge 12'], { env: { GH_REPO: 'other/product' } });
    await expect(project, 'allow', ["$env:GH_REPO = 'other/product'; $env:GH_REPO = ''; gh pr merge 12"], { tool: 'PowerShell' });
  });

  test('follows the remote gh would pick, not always origin', async () => {
    const forked = clone({ origin: 'https://github.com/owner/prototype.git', upstream: 'https://github.com/other/product.git' });
    install(forked);
    await expect(forked, 'deny', ['gh pr merge 12 --merge']);
    await expect(forked, 'allow', ['gh pr merge 12 --repo owner/prototype']);
    git(forked, 'config', 'remote.upstream.gh-resolved', 'base');
    await expect(forked, 'ask', ['gh pr merge 12 --merge']);
    git(forked, 'config', '--unset', 'remote.upstream.gh-resolved');
    git(forked, 'config', 'remote.origin.gh-resolved', 'other/product');
    await expect(forked, 'ask', ['gh pr merge 12 --merge']);
    git(forked, 'config', 'remote.origin.gh-resolved', 'base');
    await expect(forked, 'allow', ['gh pr merge 12 --merge']);
  });

  test('knows GitHub by the name ssh gives it', { skip: process.platform === 'win32' && 'the stand-in for ssh is a script' }, async () => {
    const aliased = clone({ origin: 'git@github-work:owner/prototype.git' });
    install(aliased);
    const bin = tempDir();
    write(bin, 'ssh', '#!/bin/sh\n[ "$1" = -G ] || exit 1\ncase "$2" in github-work) echo "hostname github.com" ;; *) echo "hostname $2" ;; esac\n');
    chmodSync(path.join(bin, 'ssh'), 0o755);
    const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
    await expect(aliased, 'allow', ['gh pr merge 12 --merge', 'gh pr merge https://github.com/owner/prototype/pull/12 --merge'], { env });
    git(aliased, 'remote', 'set-url', 'origin', 'git@another-host:owner/prototype.git');
    await expect(aliased, 'deny', ['gh pr merge 12 --merge'], { env });
  });

  test('a deny later in the line wins over an ask', async () => {
    await expect(project, 'deny', ['gh -R other/product pr merge 12 --merge && git push --force']);
  });
});

describe('in the product', () => {
  let product; // github.com/owner/name, with owner/prototype as its prototype
  let prototype;
  let outside;
  let env;
  let calls;
  before(() => {
    product = productRepository({ 'prototype-repository': 'owner/prototype' });
    prototype = clone({ origin: 'git@github.com:Owner/Prototype.git' });
    outside = clone({ origin: 'https://github.com/other/repo.git' });
    ({ calls, env } = fakeGh());
  });

  const inProduct = (expected, commands, tool) => expect(product, expected, commands, { env, tool });

  test('a pull request into staging merges without a question', { skip: NO_FAKE_GH }, async () => {
    await inProduct('allow', [
      'gh pr merge 12 --merge', 'gh pr merge --merge --match-head-commit abc123 --subject x 12', 'gh pr merge', 'bash -c "gh pr merge 12"', 'gh -R owner/name pr merge 12',
      'gh pr merge https://github.com/owner/name/pull/12', 'gh api -X PUT repos/owner/name/pulls/12/merge', 'gh api -X PUT repos/{owner}/{repo}/pulls/12/merge', 'gh -R other/repo pr merge 12',
      `cd '${outside}' && gh pr merge 12`, 'gh pr checks 12 --watch && gh pr merge 12 --merge', 'gh pr merge 12 --merge --delete-branch 2>&1 | tail -5', 'timeout 60 gh pr merge 12', 'time gh pr merge 12',
      'OUT="$(gh pr merge 12 --merge 2>&1)"; echo "$OUT"', 'gh pr merge 12 --squash --subject "$(gh pr view 12 --json title --jq .title) (#12)" --body ""', '(cd src && gh pr merge 12 --merge)',
      'until gh pr checks 12; do sleep 10; done; gh pr merge 12 --merge', 'for i in 1 2 3; do gh pr checks 12 && break; sleep 20; done; gh pr merge 12 --merge',
    ]);
    await inProduct('allow', ['gh pr merge 12 --merge', 'Set-Location src; gh pr merge 12', 'gh pr merge 12 --merge | Out-Null'], 'PowerShell');
    assert.ok(recorded(calls).some(({ args }) => args.includes('--repo=owner/name') && args.at(-1) === '12'), 'passes the repository on to gh');
  });

  test('a pull request into main is asked about, in every ordinary way to write the merge', { skip: NO_FAKE_GH }, async () => {
    const results = await inProduct('ask', [
      'gh pr merge 13 --merge', 'gh -R owner/name pr merge 13', 'gh pr merge -- 13', 'gh pr merge "#13"', 'gh pr merge https://github.com/owner/name/pull/13/files', 'gh api -X PUT repos/owner/name/pulls/13/merge',
      'gh api --method=PUT https://api.github.com/repos/owner/name/pulls/13/merge', 'gh api -f merge_method=merge repos/owner/name/pulls/13/merge', 'gh --cache 1h api -X PUT repos/owner/name/pulls/13/merge',
      'bash -c "gh pr merge 13"', 'timeout 60 gh pr merge 13 --merge', 'timeout -k 5 60 gh pr merge 13', 'nice -n 5 gh pr merge 13', 'time -p gh pr merge 13', 'nohup gh pr merge 13 &', 'env FOO=1 gh pr merge 13',
      'command gh pr merge 13', 'OUT="$(gh pr merge 13 --merge 2>&1)"', 'OUT=$(gh pr merge 13 --merge)', 'echo "`gh pr merge 13`"', 'gh pr merge 12 && gh pr merge 13', 'gh pr view 13 | cat && gh pr merge 13',
      'gh pr create --base main --title x --body y && gh pr merge --merge', 'if true; then gh pr merge 13; fi', 'echo ok; { gh pr merge 13; }', 'GH_REPO=owner/name gh pr merge 13',
    ]);
    for (const { permissionDecisionReason } of results) assert.match(permissionDecisionReason, /goes into main, so merging it releases to production/);
    await inProduct('ask', ['gh pr merge 13 --merge', '& gh pr merge 13', 'gh pr merge 13; git status', 'Invoke-Expression "gh pr merge 13"', '$out = gh pr merge 13 2>&1'], 'PowerShell');
  });

  test('a folder or GH_REPO that a subshell, a pipe or a background job had is gone afterwards', { skip: NO_FAKE_GH }, async () => {
    await inProduct('ask', [
      `(cd '${prototype}' && gh pr merge 5 --merge); gh pr merge 13 --merge`, `SHA=$(cd '${prototype}' && git rev-parse HEAD); gh pr merge 13 --merge`,
      `echo "$(cd '${prototype}' && git rev-parse HEAD)" && gh pr merge 13`, `echo \`cd '${prototype}'; git status\`; gh pr merge 13`, `cd '${prototype}' & gh pr merge 13`,
      '(export GH_REPO=owner/prototype; gh pr merge 5 --merge); gh pr merge 13 --merge', 'GH_REPO=owner/prototype gh pr merge 5; gh pr merge 13', `bash -c "cd '${prototype}'"; gh pr merge 13`,
      'git config --get remote.origin.url && gh pr merge 13', `env -C '${prototype}' git status; gh pr merge 13`, `git -C '${prototype}' pull && gh pr merge 13`,
    ]);
  });

  test('when the shell may or may not have moved, the command goes back to the agent', async () => {
    await inProduct('deny', [
      `cd '${prototype}' | cat; gh pr merge 13`, `false && cd '${prototype}'; gh pr merge 13`, `cd '${prototype}' || true; gh pr merge 13`, `false || cd '${prototype}' && gh pr merge 13`,
      `if false; then cd '${prototype}'; fi; gh pr merge 13`, `go() { cd '${prototype}'; }; go; gh pr merge 13`, `function go { cd '${prototype}'; }; go; gh pr merge 13`, `go() (gh pr merge 13); cd '${prototype}'; go`,
      `for i in 1 2; do gh pr merge 13; cd '${prototype}'; done`, `cd '${prototype}'; eval "cd '${product}'"; gh pr merge 13`, `cd '${prototype}'; cd -; gh pr merge 13`, `pushd '${prototype}'; popd; gh pr merge 13`,
      `noglob cd '${prototype}'; gh pr merge 13`, '((export GH_REPO=owner/prototype && echo "$(gh pr merge 13)"))',
      `case x in x) cd '${prototype}';; esac; gh pr merge 13`, `! cd '${prototype}' && gh pr merge 13`, 'if false; then export GH_REPO=owner/prototype; fi; gh pr merge 13',
      'export GH_REPO=owner/prototype; export -n GH_REPO; gh pr merge 13', 'export GH_REPO=owner/prototype; env -i PATH="$PATH" gh pr merge 13', 'GH_REPO=owner/prototype sudo gh pr merge 13',
      'export GH_REPO=owner/prototype; env -u GH_REPO gh pr merge 13', 'GH_REPO=owner/prototype; gh pr merge 13',
    ]);
    await inProduct('deny', [
      `Push-Location '${prototype}'; gh pr merge 5 --merge; Pop-Location; gh pr merge 13`, `cd '${prototype}'; gh pr merge 5; cd -; gh pr merge 13`, `if ($false) { cd '${prototype}' }; gh pr merge 13`,
      "$env:GH_REPO = 'owner/prototype'; gh pr merge 5; Remove-Item Env:GH_REPO; gh pr merge 13", `cd '${prototype}' | Out-Null; gh pr merge 13`, `$false && cd '${prototype}'; gh pr merge 13`,
    ], 'PowerShell');
  });

  test('when an earlier command in the line can change which pull request it is, the command goes back to the agent', async () => {
    await inProduct('deny', [
      'gh pr checkout 13 && gh pr merge --merge', 'git switch release/next && gh pr merge --merge', 'git checkout hotfix/x; gh pr merge', 'gh pr edit 12 --base main && gh pr merge 12 --merge', 'gh pr edit 12 -Bmain; gh pr merge 12',
      'gh api -X PATCH repos/owner/name/pulls/12 -f base=main && gh pr merge 12', 'gh pr create --base develop --title x --body y; gh pr merge --merge', 'gh pr create --base develop --title x --body y | cat && gh pr merge',
      'gh pr create --base develop --fill --dry-run && gh pr merge --merge', 'gh pr create --base develop --fill --web && gh pr merge', 'export $(cat .env | xargs) && gh pr merge 12 --merge',
      `gh api graphql -f query='mutation { updatePullRequest(input: {baseRefName: "main"}) { clientMutationId } }' && gh pr merge 12`,
      'gh pr create --title x --body y && gh pr merge', 'gh pr create --base "$BASE" --title x --body y && gh pr merge', 'gh pr create --base develop --head feature/y --title x --body y && gh pr merge',
      'git remote set-url origin git@github.com:other/repo.git && gh pr merge 12', 'gh repo set-default other/repo && gh pr merge 12', 'git config remote.origin.url git@github.com:other/repo.git; gh pr merge 12', 'git -C . branch -m other && gh pr merge',
      'bash -c "gh pr edit 12 --base main"; gh pr merge 12', 'git switch -c hotfix/y && gh pr create --base develop --title x --body y && gh pr merge',
    ]);
  });

  test('a merge that runs beside a command that changes which pull request it is, or again after it, goes back too', async () => {
    await inProduct('deny', [
      'gh pr merge --merge & gh pr checkout 13', 'gh pr merge | gh pr create --base main --title x --body y', 'gh pr merge 12 & gh pr edit 12 --base main', 'gh pr merge 12 & bash -c "gh pr edit 12 --base main"',
      'for i in 1 2; do gh pr merge; gh pr checkout 13; done', 'gh pr merge & eval "git switch release/next"', 'gh pr create --base develop --title x --body y & gh pr create --base main --title x --body y && gh pr merge',
    ]);
    await inProduct('deny', ['1..2 | ForEach-Object { gh pr merge; gh pr checkout 13 }'], 'PowerShell');
  });

  test('opening a pull request into staging and merging it in one line goes ahead', async () => {
    const own = fakeGh();
    await expect(product, 'allow', [
      'gh pr create --base develop --title x --body y && gh pr merge --merge', 'git commit -m "fix checkout switch" && gh pr create --base develop --title x --body y && gh pr merge', 'git push -u origin HEAD && gh pr create -B develop -t "a (b)" -F /tmp/body.md && gh pr merge --merge --delete-branch',
      'gh pr create --base develop --title x --body "$(cat <<\'EOF\'\nIt\'s (a) `gh pr merge 13` note\nEOF\n)" && gh pr merge --merge',
    ], { env: own.env });
    assert.deepEqual(recorded(own.calls), [], 'the line says where the pull request goes, so GitHub is not asked');
  });

  test('a command that leaves open which pull request it merges goes back to the agent', async () => {
    await inProduct('deny', [
      'gh pr merge "$URL" --merge', `cd '${prototype}' && gh pr merge "$URL" --merge`, 'GH_REPO=owner/prototype gh pr merge "$URL" --merge', 'PR=13; gh pr merge $PR', 'gh pr merge $(cat number)', 'gh pr merge `cat number`',
      'for n in 12 13; do gh pr merge $n --merge; done', 'echo 13 | xargs gh pr merge --merge', 'echo 13 | xargs -I{} gh pr merge {} --merge', 'gh pr merge 12 -R owner/prototype -R owner/name', 'gh pr merge 12 --repo ""',
      'gh api -X PUT repos/owner/name/pulls/$PR/merge', `cd '${prototype}' && gh api -X PUT repos/{owner}/name/pulls/13/merge`, "gh api graphql -f query='mutation { enablePullRequestAutoMerge(input: {}) { clientMutationId } }'",
      "gh api graphql -f query='mutation { enqueuePullRequest(input: {}) { clientMutationId } }'",
      'gh pr merge 13 --body-file <(echo hi)', 'gh pr merge https://github.com/owner/name/issues/13',
    ]);
  });

  test('the same merge written with the web address is decided, whatever the shell holds', { skip: NO_FAKE_GH }, async () => {
    for (const before of ['', `cd '${prototype}' | cat;`, 'export GH_REPO="$X";', 'export GH_HOST=ghe.example.com;', 'gh pr checkout 13 &&', 'sudo', 'env -i PATH="$PATH"']) {
      await inProduct('allow', [`${before} gh pr merge https://github.com/owner/name/pull/12 --merge`, `${before} gh pr merge https://github.com/owner/prototype/pull/13 --merge`]);
      await inProduct('ask', [`${before} gh pr merge https://github.com/owner/name/pull/13 --merge`]);
    }
  });

  test('the prototype\'s pull requests merge without a question, into its main too, and without asking GitHub', async () => {
    const own = fakeGh();
    await expect(product, 'allow', [
      'gh pr merge 13 --repo owner/prototype --merge', 'gh -R Owner/Prototype pr merge 13', 'gh pr merge https://github.com/owner/prototype/pull/13', 'gh api -X PUT repos/owner/prototype/pulls/13/merge',
      'GH_REPO=owner/prototype gh pr merge 13', 'export GH_REPO=owner/prototype; gh pr merge', `cd '${prototype}' && gh pr merge 13 --merge`, `cd '${prototype}' && git pull && gh pr merge 13`, 'bash -c "gh pr merge 13 -R owner/prototype"',
    ], { env: own.env });
    await expect(product, 'allow', ["$env:GH_REPO = 'owner/prototype'; gh pr merge 13", `cd '${prototype}'; gh pr merge 13`], { env: own.env, tool: 'PowerShell' });
    assert.deepEqual(recorded(own.calls), []);
  });

  test('without a prototype on record, its pull requests into main are asked about like any other repository\'s', { skip: NO_FAKE_GH }, async () => {
    const plain = productRepository();
    await expect(plain, 'ask', ['gh pr merge 13 --repo owner/prototype'], { env });
    await expect(plain, 'allow', ['gh pr merge 12 --repo owner/prototype'], { env });
  });

  test('a prototype on record that is the product itself changes nothing', { skip: NO_FAKE_GH }, async () => {
    const mistaken = productRepository();
    write(mistaken, '.agent-playbook.lock', `${read(mistaken, '.agent-playbook.lock')}prototype-repository owner/name\n`);
    await expect(mistaken, 'ask', ['gh pr merge 13 --merge', 'gh pr merge 13 --repo owner/name'], { env });
  });

  test('asks GitHub about the repository GH_REPO names, as gh would act on it', { skip: NO_FAKE_GH }, async () => {
    const own = fakeGh();
    await expect(product, 'allow', ['GH_REPO=other/repo gh pr merge 12'], { env: own.env });
    await expect(product, 'ask', ['export GH_REPO=other/repo && gh api -X PUT repos/{owner}/{repo}/pulls/13/merge'], { env: own.env });
    await expect(product, 'allow', ['gh pr merge 12'], { env: own.env });
    assert.deepEqual(recorded(own.calls).map(({ repo }) => repo), ['other/repo', 'other/repo', '']);
  });

  test('where a folder has several remotes, goes by the repository gh answers for', { skip: NO_FAKE_GH }, async () => {
    const forked = clone({ origin: 'https://github.com/owner/prototype.git', upstream: 'https://github.com/owner/name.git' });
    const [result] = await inProduct('ask', [`cd '${forked}' && gh pr merge 13 --merge`]);
    assert.match(result.permissionDecisionReason, /releases to production/);
    await inProduct('allow', [`cd '${forked}' && gh pr merge 12 --merge`]);
    git(forked, 'config', 'remote.origin.gh-resolved', 'owner/name');
    await inProduct('ask', [`cd '${forked}' && gh pr merge 13 --merge`]);
  });

  test('asks when gh cannot say where the pull request goes', async () => {
    await inProduct('ask', ['gh pr merge 14', 'gh api -X PUT repos/owner/name/pulls/14/merge']);
    const bin = tempDir();
    if (process.platform !== 'win32') symlinkSync(execFileSync('/bin/sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim(), path.join(bin, 'git'));
    await expect(product, 'ask', ['gh pr merge 12', 'gh pr merge 13', 'gh pr merge https://github.com/owner/name/pull/12'], { env: { PATH: bin } });
  });

  test('asks about merges that are no ordinary pull request merge', async () => {
    const [admin, branches] = await inProduct('ask', ['gh pr merge 12 --admin --merge', 'gh api -X POST repos/owner/name/merges -f base=main -f head=develop', 'gh pr merge 12 --an-option-of-tomorrow']);
    assert.match(admin.permissionDecisionReason, /--admin skips the checks/);
    assert.match(branches.permissionDecisionReason, /without a pull request/);
  });

  test('says a release only when it is this product\'s', { skip: NO_FAKE_GH }, async () => {
    const [elsewhere] = await inProduct('ask', ['gh -R other/repo pr merge 13']);
    assert.doesNotMatch(elsewhere.permissionDecisionReason, /production/);
    await inProduct('ask', ['gh pr merge 12 -R ghe.example.com/owner/name', 'gh pr merge https://ghe.example.com/owner/prototype/pull/12']);
  });

  test('finds the merge behind programs that start another one, known or not', { skip: NO_FAKE_GH }, async () => {
    await inProduct('ask', [
      'noglob gh pr merge 13 --merge', 'nocorrect gh pr merge 13', 'script -q /dev/null gh pr merge 13 --merge', 'watch -n 30 gh pr merge 13', 'flock /tmp/x.lock gh pr merge 13', 'setsid gh pr merge 13',
      'op run -- gh pr merge https://github.com/owner/name/pull/13 --merge',
    ]);
    await inProduct('deny', [
      'arch -arm64 gh pr merge 13 --merge', 'op run -- gh pr merge 13 --merge', 'direnv exec . gh pr merge 13', 'find . -maxdepth 0 -exec gh pr merge 13 --merge \\;', 'parallel gh pr merge ::: 12 13', 'env $(cat .env) gh pr merge 13',
      'repeat 2 gh pr merge 13', "trap 'gh pr merge 13' EXIT",
    ]);
    await inProduct('allow', ['op run -- gh pr merge https://github.com/owner/name/pull/12 --merge', 'op run -- gh pr view 13', 'echo gh pr merge 13', 'brew install gh', 'trap "rm -f /tmp/x" EXIT; gh pr merge 12']);
    await inProduct('deny', ['sudo gh pr merge 13 --merge', "Start-Process cmd -ArgumentList '/c','gh','pr','merge','13'"], 'PowerShell');
    await inProduct('ask', ["Start-Process gh -ArgumentList 'pr','merge','13','--merge' -Wait -NoNewWindow", 'sudo gh pr merge https://github.com/owner/name/pull/13'], 'PowerShell');
  });

  test('a heredoc the shell expands runs what is in its substitutions', { skip: NO_FAKE_GH }, async () => {
    await inProduct('ask', ['cat <<EOF\n$(gh pr merge 13)\nEOF', 'cat > notes.md <<EOF\nsee "this" `gh pr merge 13`\nEOF\necho done']);
    await inProduct('allow', ["cat <<'EOF'\n$(gh pr merge 13)\nEOF", 'cat <<\\EOF\n`gh pr merge 13`\nEOF', 'cat <<EOF\nrun gh pr merge 13 by hand\nEOF\ngh pr merge 12', 'cat <<EOF\nan escaped \\`gh pr merge 13\\`\nEOF', 'cat <<EOF\n{"a": "say \\"$(date)\\"", "b": "gh pr merge 13"}\nEOF\ngh pr merge 12', 'cat <<EOF; gh pr merge 12\nit\'s $(date)\nEOF']);
  });

  test('a guard that fails asks before a merge, since that could be a release', { skip: NO_FAKE_GH }, async () => {
    const deep = (inner) => `echo ${'$('.repeat(20000)}${inner}${')'.repeat(20000)}`;
    const [result] = await inProduct('ask', [deep('gh pr merge 13')]);
    assert.match(result.permissionDecisionReason, /The guard failed/);
    const { systemMessage } = runHook(product, 'Bash', { command: deep('ls') }, { env });
    assert.match(systemMessage, /guard failed and allowed this call/, 'any other command goes through, as before');
  });

  test('leaves gh commands that merge nothing alone', async () => {
    await inProduct('allow', ['gh pr view 13', 'gh pr merge --help', 'gh api repos/owner/name/pulls/13/merge', 'gh api graphql -f query="{ viewer { login } }"', 'gh pr create --base main --title "gh pr merge" --body y', 'echo "gh pr merge 13"']);
  });

  test('GitHub MCP merges follow the same rules, whatever the server is called', { skip: NO_FAKE_GH }, () => {
    const merge = (input, tool = 'mcp__github__merge_pull_request') => runHook(product, tool, { owner: 'owner', repo: 'name', ...input }, { env }).permissionDecision;
    assert.equal(merge({ pullNumber: 12 }), 'allow');
    assert.equal(merge({ pull_number: 12 }, 'mcp__plugin_engineering_github__merge_pull_request'), 'allow', 'the name older servers use');
    assert.equal(merge({ pullNumber: 13 }), 'ask');
    assert.equal(merge({ pullNumber: 14 }), 'ask');
    assert.equal(merge({ repo: 'PROTOTYPE', pullNumber: 13 }), 'allow');
    assert.equal(merge({ owner: 'owner/../x', pullNumber: 12 }), 'ask');
    assert.equal(merge({ pullNumber: 'twelve' }), 'ask');
  });
});

describe('in a product with branch names of its own', () => {
  test('goes by the staging branch named at install, and in other repositories by develop', { skip: NO_FAKE_GH }, async () => {
    const product = productRepository({ 'staging-branch': 'staging', 'production-branch': 'release' }, ['release', 'staging']);
    const { env } = fakeGh();
    await expect(product, 'allow', ['gh pr merge 15 --merge', 'gh pr merge 12 --repo other/repo'], { env });
    await expect(product, 'ask', ['gh pr merge 12 --merge', 'gh pr merge 13 --merge', 'gh pr merge 15 --repo other/repo'], { env });
  });

  test('a staging branch called main says nothing about main in other repositories', { skip: NO_FAKE_GH }, async () => {
    const trunk = productRepository({ 'staging-branch': 'main', 'production-branch': 'release' }, ['release', 'main']);
    const { env } = fakeGh();
    await expect(trunk, 'allow', ['gh pr merge 13 --merge'], { env });
    await expect(trunk, 'ask', ['gh pr merge 13 -R other/product --merge', 'gh api -X PUT repos/other/product/pulls/13/merge'], { env });
  });
});

describe('without a lock that says which profile this is', () => {
  const merges = ['gh pr merge 12 --merge', 'gh -R owner/name pr merge 12', 'gh pr merge "$PR"', 'gh api -X PUT repos/owner/name/pulls/12/merge'];

  test('every merge is asked about', async () => {
    const bare = clone({ origin: 'https://github.com/owner/name.git' });
    await expect(bare, 'ask', merges);
    assert.equal(runHook(bare, 'mcp__github__merge_pull_request', { owner: 'owner', repo: 'name', pullNumber: 12 }).permissionDecision, 'ask');
  });

  test('and so it is when the lock says two things at once', async () => {
    const torn = clone({ origin: 'https://github.com/owner/name.git' });
    install(torn);
    write(torn, '.agent-playbook.lock', `${read(torn, '.agent-playbook.lock')}profile product\n`);
    await expect(torn, 'ask', merges);
    write(torn, '.agent-playbook.lock', '# one note\n# another\nversion 1.0.0\nprofile prototype\nprofile prototype\n');
    await expect(torn, 'allow', ['gh pr merge 12 --merge']);
  });
});
