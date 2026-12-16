import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync } from 'node:fs';
import path from 'node:path';
import { before, describe, test } from 'node:test';

import { git, HOOK, initRepo, install, read, runHook, tempDir, write } from './helpers.mjs';

let project;
let outside;

before(() => {
  project = initRepo(tempDir());
  write(project, 'src/page.txt', 'v1\n');
  install(project);
  git(project, 'add', '-A');
  git(project, 'commit', '-q', '-m', '[TEST] baseline');
  git(project, 'branch', 'develop');
  git(project, 'switch', '-q', '-c', 'feature/x');

  outside = initRepo(tempDir());
  write(outside, 'notes.txt', 'notes\n');
  git(outside, 'add', '-A');
  git(outside, 'commit', '-q', '-m', '[TEST] another repository');
});

const decision = (tool, input, options) => runHook(project, tool, input, options).permissionDecision;
const bash = (command, options) => decision('Bash', { command }, options);
const powershell = (command, options) => decision('PowerShell', { command }, options);

function onBranch(branch, run) {
  git(project, 'switch', '-q', branch);
  try {
    run();
  } finally {
    git(project, 'switch', '-q', 'feature/x');
  }
}

function expect(expected, commands) {
  for (const command of commands) assert.equal(bash(command), expected, command);
}

function expectPowerShell(expected, commands) {
  for (const command of commands) assert.equal(powershell(command), expected, command);
}

describe('git push', () => {
  test('denies force-pushing in every spelling', () => {
    expect('deny', ['git push --force', 'git push -f origin feature/x', 'git push -uf origin HEAD', 'git push --force-with-lease', 'git push --force-with-lease=feature/x:abc origin feature/x', 'git push origin +feature/x']);
  });

  test('denies deleting branches on GitHub', () => {
    expect('deny', ['git push --delete origin feature/x', 'git push -d origin feature/x', 'git push origin :feature/x', 'git push --prune origin']);
  });

  test('denies pushing to main or develop, or everything at once', () => {
    expect('deny', ['git push origin main', 'git push origin develop', 'git push origin HEAD:develop', 'git push origin feature/x:refs/heads/main', 'git push --all', 'git push --mirror', 'git push --no-verify']);
  });

  test('decides a bare push by the current branch', () => {
    expect('allow', ['git push', 'git push -u origin HEAD', 'git push origin feature/x']);
    onBranch('develop', () => expect('deny', ['git push', 'git push -u origin HEAD']));
  });
});

describe('git commit', () => {
  test('denies committing on main or develop and allows it on a feature branch', () => {
    expect('allow', ['git commit -m "[TEST] change"']);
    for (const branch of ['main', 'develop']) onBranch(branch, () => expect('deny', ['git commit -m "[TEST] change"']));
  });

  test('denies skipping hooks, and reads a message that looks like an option as a message', () => {
    expect('deny', ['git commit --no-verify -m x', 'git commit -n -m x', 'git commit -anm x']);
    expect('allow', ['git commit -am "-n"', 'git commit -m -n', 'git commit -S -m x']);
  });
});

describe('discarding work', () => {
  test('denies commands that throw away uncommitted work', () => {
    expect('deny', [
      'git reset --hard', 'git reset --hard HEAD~1', 'git clean -fd', 'git clean -f',
      'git checkout -- src/page.txt', 'git checkout .', 'git checkout src/page.txt', 'git checkout HEAD src/page.txt', 'git checkout -f develop',
      'git restore src/page.txt', 'git restore --staged --worktree src/page.txt', 'git restore --source=HEAD~1 src/page.txt',
      'git switch --discard-changes develop', 'git switch -f develop', 'git switch -C develop', 'git checkout -B develop',
      'git stash drop', 'git stash clear', 'git branch -D develop', 'git branch -d develop', 'git branch --delete develop',
      'git rm -f src/page.txt', 'git rm --force src/page.txt', 'git rm -rf src', 'git worktree remove --force ../tree', 'git worktree remove -f ../tree',
    ]);
  });

  test('allows the safe neighbours of those commands', () => {
    expect('allow', [
      'git reset HEAD~1', 'git reset --soft HEAD~1', 'git clean -n', 'git clean -fdn', 'git clean -fd --dry-run',
      'git checkout develop', 'git checkout -b feature/y', 'git checkout -', 'git checkout --theirs src/page.txt', 'git checkout develop --',
      'git restore --staged src/page.txt', 'git restore --theirs src/page.txt', 'git switch develop', 'git switch -c feature/z',
      'git stash', 'git stash push -m "set aside: header"', 'git stash pop', 'git stash list',
      'git status', 'git log --oneline -5', 'git branch --list', 'git merge origin/develop', 'git merge --abort', 'git fetch --prune origin',
      'git rm src/page.txt', 'git rm -r --cached src', 'git rm -rf --cached src', 'git rm -f -n src/page.txt', 'git worktree remove ../tree', 'git worktree list',
    ]);
  });

  test('suggests stashing when it blocks a discard', () => {
    assert.match(runHook(project, 'Bash', { command: 'git checkout -- .' }).permissionDecisionReason, /git stash push -m/);
  });
});

describe('reading command lines', () => {
  test('reads every command in a line, through subshells, nested shells and prefixes', () => {
    expect('deny', [
      'echo ok && git push origin main', 'git status; git push --force', 'ls | grep x || git reset --hard',
      'bash -c "git push --force"', 'sh -lc \'git commit --no-verify -m x\'', 'eval git push origin main',
      '(cd src && git push -f)', 'git -C . push origin main', 'git -c color.ui=always push --force',
      'FOO=1 git push --force', 'env GIT_TRACE=1 git push --force', 'sudo git push --force', 'echo $(git push --force)', 'echo `git push --force`',
      'if true; then git push -f; fi', 'git status\ngit push --force', '/usr/bin/git push --force',
      'git.exe push --force', 'powershell.exe -NoProfile -Command "git push --force"', 'cmd //c "git push --force"',
      'GIT push --force', 'Bash -c "git push --force"',
    ]);
  });

  test('ignores git words inside quoted text, comments and heredocs', () => {
    expect('allow', [
      'echo "git push --force"', 'git commit -m "do not git push --force"', 'grep -rn "reset --hard" src', 'echo hi # git push --force',
      `git commit -m "$(cat <<'EOF'\n[TEST] notes about git push --force\nEOF\n)"`,
      `cat > notes.md <<'EOF'\ngit push --force\ngit reset --hard\nEOF`,
      `cat <<-EOF > notes.md\n\tgit push --force\n\tEOF\necho done`,
    ]);
  });

  // The paths are quoted because on Windows they contain backslashes, which Bash would read as escapes.
  test('applies git rules to this project only', () => {
    expect('allow', [`git -C '${outside}' commit -m x`, `cd '${outside}' && git push --force`]);
  });

  test('treats a worktree of the project as the project', () => {
    const tree = path.join(tempDir(), 'tree');
    git(project, 'worktree', 'add', '-q', tree, 'develop');
    try {
      expect('deny', [`git -C '${tree}' commit -m x`]);
    } finally {
      git(project, 'worktree', 'remove', '--force', tree);
    }
  });

  test('reads Git Bash paths such as /c/Users on Windows', { skip: process.platform !== 'win32' && 'Git Bash runs on Windows only' }, () => {
    const gitBash = project.replace(/^([a-zA-Z]):/, (_, drive) => `/${drive.toLowerCase()}`).replaceAll('\\', '/');
    expect('deny', [`rm -rf ${gitBash}/.claude`, `cd ${gitBash} && git push --force`, `git -C ${gitBash} push --force`]);
  });
});

describe('case', () => {
  test('matches protected paths in any case where the file system ignores case', (t) => {
    if (!existsSync(path.join(project, '.CLAUDE'))) return t.skip('this file system tells .CLAUDE from .claude');
    expect('deny', ['rm -rf .CLAUDE', 'echo x > .Claude/Settings.json', 'rm .GITHUB/workflows/deploy.yml']);
    expectPowerShell('deny', ['REMOVE-ITEM .CLAUDE -RECURSE', 'Set-Content .Agent-Playbook.lock x']);
    assert.equal(decision('Write', { file_path: path.join(project, '.CLAUDE/settings.json'), content: 'x' }), 'deny');
  });
});

describe('PowerShell', () => {
  test('applies the git and gh rules', () => {
    expectPowerShell('deny', [
      'git push --force', 'git push origin main', 'git reset --hard', 'git checkout -- src\\page.txt', 'git clean -fd',
      'git.exe push -f', '& git push --force', 'git status; git push --force', 'git status && git push --force',
      'git stash drop stash@{0}', '$out = git push --force 2>&1', '$null=git push --force', 'gh run rerun 123',
    ]);
    expectPowerShell('ask', ['gh pr merge 12 --merge']);
    expectPowerShell('allow', ['git status', 'git push -u origin HEAD', 'git commit -m "[TEST] change"', 'git stash push -m "[TEST] wip"', 'gh pr list --author "@me" --state open']);
    onBranch('develop', () => expectPowerShell('deny', ['git commit -m "[TEST] change"', 'git push']));
  });

  test('reads nested shells, script blocks and Invoke-Expression', () => {
    const encoded = Buffer.from('git push --force', 'utf16le').toString('base64');
    expectPowerShell('deny', [
      'powershell -NoProfile -Command "git push --force"', 'pwsh -c "Remove-Item .claude -Recurse"', `powershell -EncodedCommand ${encoded}`,
      'cmd /c "del .claude\\settings.json"', 'cmd /c rd /s /q .claude', 'bash -c "git push --force"',
      'Invoke-Expression "git push --force"', "iex 'git reset --hard'", 'Invoke-Command { git push --force }', 'if ($true) { git push -f }',
    ]);
  });

  test('ignores git words in strings, here-strings and comments', () => {
    expectPowerShell('allow', [
      'Write-Output "git push --force"', "git commit -m 'do not git push --force'", "Write-Output 'it''s git push --force'",
      'Write-Output "say `"git push --force`""', 'git status # git push --force', 'git status <# git push --force #>',
      "git commit -m @'\n[TEST] notes about git push --force\n'@", 'Set-Content -Path notes.md -Value @"\ngit reset --hard\n"@',
    ]);
  });

  test('denies cmdlets and aliases that remove or write playbook and workflow files', () => {
    expectPowerShell('deny', [
      'Remove-Item -Recurse -Force .claude', 'rm -r -fo .claude\\skills', 'del .agent-playbook.lock', 'ri .github\\workflows\\deploy.yml',
      'Remove-Item -Path:.claude', 'Remove-Item src\\page.txt, .claude', 'Remove-Item .claude\\skills\\*\\SKILL.md', 'Remove-Item .',
      'Move-Item AGENTS.md old.md', 'Rename-Item .claude\\settings.json old.json', 'Set-Content .agent-playbook.lock x',
      'Add-Content -Path AGENTS.md -Value x', "'x' | Out-File .github\\workflows\\new.yml", 'Copy-Item ..\\x.yml .github\\workflows\\',
      'New-Item -Force .claude\\settings.json', 'Clear-Content CLAUDE.md', 'echo x > .agent-playbook.lock', 'Write-Output x *>> .claude\\settings.json',
      'Set-Location .claude; Remove-Item skills -Recurse', 'cd .github; del workflows\\deploy.yml',
      "node -e \"require('fs').writeFileSync('.claude\\\\settings.json', '')\"",
    ]);
  });

  test('allows reading those files, writing elsewhere and dry runs', () => {
    expectPowerShell('allow', [
      'Get-Content .agent-playbook.lock', 'Get-ChildItem .claude -Recurse', 'Select-String -Path AGENTS.md -Pattern Never',
      'Remove-Item -Recurse -Force node_modules', 'Set-Content -Path src\\page.txt -Value .agent-playbook.lock', 'Remove-Item .claude -Recurse -WhatIf',
      'git status 2>&1 | Out-Null', 'Write-Output x 2> $null', 'Copy-Item src\\page.txt src\\copy.txt', 'node scripts\\build.js',
    ]);
  });
});

describe('gh', () => {
  test('asks before a merge, denies re-runs and repository changes', () => {
    expect('ask', ['gh pr merge 12 --merge', 'gh api -X PUT repos/owner/name/pulls/12/merge', 'gh -R owner/name pr merge 12']);
    expect('deny', ['gh run rerun 123', 'gh workflow run deploy.yml', 'gh repo delete owner/name --yes', 'gh repo edit --visibility public']);
    expect('allow', ['gh pr create --base develop --title x --body y', 'gh pr view 12 --json files', 'gh run watch 123 --exit-status']);
  });

  test('a deny later in the line wins over an ask', () => {
    expect('deny', ['gh pr merge 12 --merge && git push --force']);
  });
});

describe('GitHub MCP tools', () => {
  const repo = { owner: 'owner', repo: 'name' };
  const writes = (branch) => ({
    push_files: { ...repo, branch, files: [{ path: 'src/page.txt', content: 'v2\n' }], message: 'x' },
    create_or_update_file: { ...repo, branch, path: 'src/page.txt', content: 'v2\n', message: 'x' },
    delete_file: { ...repo, branch, path: 'src/page.txt', message: 'x' },
  });

  test('asks before a merge, whatever the server is called', () => {
    for (const tool of ['mcp__github__merge_pull_request', 'mcp__plugin_engineering_github__merge_pull_request']) {
      assert.equal(decision(tool, { ...repo, pullNumber: 12, merge_method: 'merge' }), 'ask', tool);
    }
  });

  test('denies writing to main or develop, or to no named branch, and allows a feature branch', () => {
    for (const branch of ['main', 'develop', 'refs/heads/main', ' develop ', '', undefined]) {
      for (const [name, input] of Object.entries(writes(branch))) assert.equal(decision(`mcp__github__${name}`, input), 'deny', `${name} to ${branch}`);
    }
    for (const [name, input] of Object.entries(writes('feature/x'))) assert.equal(decision(`mcp__github__${name}`, input), 'allow', name);
    assert.match(runHook(project, 'mcp__github__push_files', writes('develop').push_files).permissionDecisionReason, /open-pr/);
  });

  test('leaves the other tools of the server alone', () => {
    assert.equal(decision('mcp__github__get_file_contents', { ...repo, path: 'README.md', ref: 'main' }), 'allow');
    assert.equal(decision('mcp__github__create_pull_request', { ...repo, head: 'feature/x', base: 'develop', title: 'x' }), 'allow');
    assert.equal(decision('mcp__github__merge_pull_request_status', { ...repo, pullNumber: 12 }), 'allow');
  });
});

describe('protected files', () => {
  test('denies shell commands that write to or remove playbook and workflow files', () => {
    expect('deny', [
      'echo x > .agent-playbook.lock', 'echo x >> AGENTS.md', 'cat x > .github/workflows/new.yml', 'echo x &> .claude/settings.json',
      'sed -i "" "s/a/b/" .claude/skills/status/SKILL.md', 'sed -i.bak s/a/b/ CLAUDE.md', 'perl -pi -e "s/a/b/" AGENTS.md',
      'rm -rf .claude', 'rm -rf .claude/skills', 'rm .claude/skills/*/SKILL.md', 'rm -rf .github', 'rm -rf .', 'rm -rf ./.claude/hooks',
      'mv .claude/settings.json /tmp/x', 'cp /tmp/x .github/workflows/deploy.yml', 'tee .claude/hooks/agent-playbook-guard.mjs < /dev/null',
      'git rm .claude/skills/status/SKILL.md', 'git mv AGENTS.md README.md',
      'node -e "require(\'fs\').writeFileSync(\'.agent-playbook.lock\', \'\')"', 'python3 -c "open(\'.claude/settings.json\', \'w\')"',
    ]);
  });

  test('allows reading those files and writing elsewhere', () => {
    expect('allow', [
      'cat .agent-playbook.lock', 'cat AGENTS.md', 'grep -n version .agent-playbook.lock', 'head -5 CLAUDE.md',
      'echo x > src/page.txt', 'echo x 2>/dev/null', 'git diff > /tmp/changes.diff', 'ls 2>&1 | head',
      'rm -rf node_modules', 'sed -i "" s/a/b/ src/page.txt', 'cp src/page.txt src/copy.txt', 'node scripts/build.js',
    ]);
  });

  test('denies the edit tools on workflow, lock, settings and installed files', () => {
    for (const file of ['.github/workflows/deploy.yml', '.agent-playbook.lock', '.claude/settings.json', '.claude/skills/open-pr/SKILL.md', '.claude/hooks/agent-playbook-guard.mjs']) {
      assert.equal(decision('Edit', { file_path: path.join(project, file), old_string: 'a', new_string: 'b' }), 'deny', file);
      assert.equal(decision('Write', { file_path: path.join(project, file), content: 'x' }), 'deny', file);
      assert.equal(decision('MultiEdit', { file_path: path.join(project, file), edits: [] }), 'deny', file);
    }
    assert.equal(decision('Write', { file_path: '.github/workflows/new.yml', content: 'x' }), 'deny', 'relative path');
    assert.equal(decision('NotebookEdit', { notebook_path: path.join(project, '.github/workflows/x.ipynb'), new_source: 'x' }), 'deny');
  });

  test('allows ordinary edits, local settings and files in other repositories', () => {
    for (const file of ['src/page.txt', '.claude/settings.local.json', '.github/pull_request_template.md', 'README.md']) {
      assert.equal(decision('Write', { file_path: path.join(project, file), content: 'x' }), 'allow', file);
    }
    assert.equal(decision('Write', { file_path: path.join(outside, '.agent-playbook.lock'), content: 'x' }), 'allow');
  });
});

describe('the agent-playbook block', () => {
  const agents = () => path.join(project, 'AGENTS.md');
  const edit = (old_string, new_string, extra = {}) => decision('Edit', { file_path: agents(), old_string, new_string, ...extra });

  test('denies edits that change the block and allows edits outside it', () => {
    assert.equal(edit('Commit or push to `main` or `develop` directly.', 'Commit anywhere.'), 'deny');
    assert.equal(edit('`develop`', '`dev`', { replace_all: true }), 'deny');
    assert.equal(edit('<!-- agent-playbook:begin -->', ''), 'deny');
    assert.equal(edit('## Project details', '<!-- agent-playbook:end -->\n## Project details'), 'deny', 'a second marker breaks the block');
    assert.equal(edit('_address of the published prototype_', 'https://prototype.example.test'), 'allow');
    assert.equal(edit('text that is not in the file', 'x'), 'allow', 'Claude Code rejects this edit on its own');
    assert.equal(decision('Edit', { file_path: path.join(project, 'CLAUDE.md'), old_string: '@AGENTS.md', new_string: '' }), 'deny');
  });

  test('checks every step of a MultiEdit', () => {
    const multi = (edits) => decision('MultiEdit', { file_path: agents(), edits });
    assert.equal(multi([{ old_string: '_address of the published prototype_', new_string: 'x' }, { old_string: '## Never', new_string: '## Rarely' }]), 'deny');
    assert.equal(multi([{ old_string: '_address of the published prototype_', new_string: 'x' }]), 'allow');
  });

  test('compares a full rewrite with the current block', () => {
    const text = read(project, 'AGENTS.md');
    const rewrite = (content) => decision('Write', { file_path: agents(), content });
    assert.equal(rewrite(`${text}\nMore notes.\n`), 'allow');
    assert.equal(rewrite(text.replace('## Never', '## Rarely')), 'deny');
    assert.equal(rewrite('# A fresh file\n'), 'deny');
  });
});

// A stand-in for gh that answers where a pull request goes: 12 into develop, 13 into main, any other number
// fails, as gh does for a pull request it cannot find. With no pull request named, it answers for the current
// branch's, which goes into develop. It writes each call's arguments to GH_CALLS.
const FAKE_GH = `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.GH_CALLS, JSON.stringify(args) + '\\n');
const view = args[0] === 'pr' && args[1] === 'view';
const target = view ? (args.includes('--') ? args[args.length - 1] : 'current') : (args.find((a) => /pulls\\/\\d+$/.test(a)) ?? '');
const number = target === 'current' ? 12 : Number((target.match(/(\\d+)$/) ?? [])[1]);
const base = { 12: 'develop', 13: 'main' }[number];
if (!base) process.exit(1);
console.log(base);
`;

describe('the product profile', () => {
  let product;
  let env;
  let calls;
  before(() => {
    product = initRepo(tempDir());
    write(product, 'src/page.txt', 'v1\n');
    install(product, 'product');
    git(product, 'add', '-A');
    git(product, 'commit', '-q', '-m', '[TEST] baseline');
    git(product, 'branch', 'develop');
    git(product, 'switch', '-q', '-c', 'feature/x');

    const bin = tempDir();
    write(bin, 'gh', FAKE_GH);
    chmodSync(path.join(bin, 'gh'), 0o755);
    calls = path.join(tempDir(), 'calls.jsonl');
    env = { PATH: `${bin}${path.delimiter}${process.env.PATH}`, GH_CALLS: calls };
  });

  const run = (command, tool = 'Bash', options = { env }) => runHook(product, tool, { command }, options);
  const expectProduct = (expected, commands, tool) => {
    for (const command of commands) assert.equal(run(command, tool).permissionDecision, expected, command);
  };

  test('denies force pushes, and pushes to main or develop', () => {
    expectProduct('deny', [
      'git push --force', 'git push -f origin feature/x', 'git push --force-with-lease', 'git push origin +feature/x',
      'git push origin main', 'git push origin HEAD:develop', 'git push origin --delete develop', 'git push origin :main',
      'git push --all', 'git push --mirror', 'bash -c "git push --force"', 'echo ok && git push origin develop',
    ]);
    expectProduct('deny', ['git push --force', 'git push origin develop', 'pwsh -c "git push -f"'], 'PowerShell');
  });

  test('decides a bare push by the current branch, naming the procedure that changes it', () => {
    expectProduct('allow', ['git push', 'git push -u origin HEAD']);
    for (const [branch, procedure] of [['develop', /ship-to-staging/], ['main', /release, hotfix/]]) {
      git(product, 'switch', '-q', branch);
      try {
        const result = run('git push');
        assert.equal(result.permissionDecision, 'deny', branch);
        assert.match(result.permissionDecisionReason, procedure, branch);
        assert.equal(run('git commit -m "[TEST] change"').permissionDecision, 'allow', `commit on ${branch}`);
      } finally {
        git(product, 'switch', '-q', 'feature/x');
      }
    }
  });

  test('asks before a pull request is merged into main, since that deploys production', () => {
    expectProduct('ask', ['gh pr merge 13 --merge', 'gh -R owner/name pr merge 13', 'gh api -X PUT repos/owner/name/pulls/13/merge', 'bash -c "gh pr merge 13"']);
    expectProduct('ask', ['gh pr merge 13 --merge'], 'PowerShell');
    expectProduct('ask', ['gh pr merge 12 && gh pr merge 13'], 'Bash');
    expectProduct('deny', ['gh pr merge 12 --merge && git push --force'], 'Bash');
  });

  test('asks when GitHub cannot say where the pull request goes', () => {
    expectProduct('ask', ['gh pr merge 14', 'gh api -X PUT repos/owner/name/pulls/14/merge']);
    const noGh = { env: { PATH: tempDir(), GH_CALLS: calls } };
    assert.equal(run('gh pr merge 12', 'Bash', noGh).permissionDecision, 'ask', 'gh not installed');
  });

  test('merges a pull request into develop without a question, since that only updates staging', { skip: process.platform === 'win32' && 'the stand-in for gh is a script, which Windows does not run without a shell' }, () => {
    expectProduct('allow', [
      'gh pr merge 12 --merge', 'gh pr merge --merge --match-head-commit abc123 --subject x 12', 'gh pr merge', 'bash -c "gh pr merge 12"',
      'gh -R owner/name pr merge 12', 'gh pr merge https://github.com/owner/name/pull/12', 'gh api -X PUT repos/owner/name/pulls/12/merge',
    ]);
    expectProduct('allow', ['gh pr merge 12 --merge'], 'PowerShell');
    const asked = read(path.dirname(calls), path.basename(calls)).trim().split('\n').map((line) => JSON.parse(line));
    assert.ok(asked.some((args) => args.includes('--repo=owner/name') && args.at(-1) === '12'), 'passes the repository on to gh');
    const merge = runHook(product, 'mcp__github__merge_pull_request', { owner: 'owner', repo: 'name', pullNumber: 12 }, { env });
    assert.equal(merge.permissionDecision, 'allow');
  });

  test('asks before a GitHub MCP merge into main, and denies its writes to main or develop', () => {
    const github = (name, input) => runHook(product, `mcp__github__${name}`, { owner: 'owner', repo: 'name', ...input }, { env });
    assert.equal(github('merge_pull_request', { pullNumber: 13 }).permissionDecision, 'ask');
    assert.equal(github('merge_pull_request', { pullNumber: 14 }).permissionDecision, 'ask');
    assert.equal(github('merge_pull_request', { owner: 'owner/../x', pullNumber: 12 }).permissionDecision, 'ask', 'an owner that is not a name');
    for (const [branch, procedure] of [['develop', /ship-to-staging/], ['main', /release, hotfix/]]) {
      const result = github('push_files', { branch, files: [{ path: 'src/page.txt', content: 'v2\n' }], message: 'x' });
      assert.equal(result.permissionDecision, 'deny', branch);
      assert.match(result.permissionDecisionReason, procedure, branch);
    }
    assert.equal(github('create_or_update_file', { branch: 'feature/x', path: 'src/page.txt', content: 'v2\n', message: 'x' }).permissionDecision, 'allow');
  });

  test('leaves everything else to the engineers', () => {
    expectProduct('allow', [
      'git push origin --delete feature/old', 'git push --no-verify', 'git commit --no-verify -m x',
      'git reset --hard', 'git clean -fd', 'git checkout -- src/page.txt', 'git rm -f src/page.txt', 'git branch -D feature/old',
      'gh run rerun 123', 'gh workflow run deploy.yml', 'gh pr create --base develop --title x --body y', 'rm -rf .github/workflows', 'echo x > .github/workflows/deploy.yml',
    ]);
    expectProduct('allow', ['Remove-Item -Recurse -Force .github\\workflows', 'git reset --hard'], 'PowerShell');
    const edit = runHook(product, 'Edit', { file_path: path.join(product, '.github/workflows/deploy.yml'), old_string: 'a', new_string: 'b' });
    assert.equal(edit.permissionDecision, 'allow');
  });
});

describe('running', () => {
  test('AGENT_PLAYBOOK_GUARD=off turns every check off', () => {
    assert.equal(bash('git push --force', { env: { AGENT_PLAYBOOK_GUARD: 'off' } }), 'allow');
  });

  test('a broken guard allows the call and says why, exiting with 0', () => {
    const result = spawnSync(process.execPath, [HOOK], { input: '{not json', env: { ...process.env, CLAUDE_PROJECT_DIR: project, AGENT_PLAYBOOK_GUARD: '' }, encoding: 'utf8' });
    assert.equal(result.status, 0);
    const output = JSON.parse(result.stdout);
    assert.equal(output.hookSpecificOutput, undefined, 'no decision, so the normal permission flow applies');
    assert.match(output.systemMessage, /agent-playbook guard failed and allowed this call/);
    assert.match(result.stderr, /agent-playbook guard failed and allowed this call/);
  });

  test('settings.json starts the installed copy with node directly, without a shell', () => {
    const settings = JSON.parse(read(project, '.claude/settings.json'));
    const entry = settings.hooks.PreToolUse.find((e) => e.hooks.some((hook) => (hook.args ?? []).some((arg) => arg.includes('agent-playbook-guard'))));
    // Claude Code reads a matcher with characters beyond letters, digits, _, -, spaces, commas and | as an
    // unanchored regular expression.
    assert.match(entry.matcher, /[^\w\s,|-]/);
    const matches = (tool) => new RegExp(entry.matcher).test(tool);
    for (const tool of ['Bash', 'PowerShell', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit', 'mcp__github__merge_pull_request', 'mcp__github__push_files', 'mcp__github__create_or_update_file', 'mcp__plugin_engineering_github__delete_file']) {
      assert.ok(matches(tool), tool);
    }
    for (const tool of ['BashOutput', 'TodoWrite', 'mcp__trello__trelloWriteCard', 'mcp__github__get_file_contents', 'mcp__github__merge_pull_request_status']) {
      assert.ok(!matches(tool), tool);
    }
    const [hook] = entry.hooks;
    assert.equal(hook.command, 'node');
    // Claude Code replaces ${CLAUDE_PROJECT_DIR} in each argument, then starts the program as it is.
    const args = hook.args.map((arg) => arg.replaceAll('${CLAUDE_PROJECT_DIR}', project));
    const input = JSON.stringify({ tool_name: 'PowerShell', tool_input: { command: 'git push --force' }, cwd: project });
    const result = spawnSync(process.execPath, args, { input, env: { ...process.env, CLAUDE_PROJECT_DIR: project, AGENT_PLAYBOOK_GUARD: '' }, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).hookSpecificOutput.permissionDecision, 'deny');
  });
});
