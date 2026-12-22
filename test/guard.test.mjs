import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { before, describe, test } from 'node:test';

import { git, HOOK, initRepo, install, productRepository, read, runHook, tempDir, write } from './helpers.mjs';

let project;
let outside;

// The addresses are only read back from the configuration: nothing in these tests reaches GitHub.
before(() => {
  project = initRepo(tempDir());
  git(project, 'remote', 'add', 'origin', 'https://github.com/owner/name.git');
  write(project, 'src/page.txt', 'v1\n');
  install(project);
  git(project, 'add', '-A');
  git(project, 'commit', '-q', '-m', '[TEST] baseline');
  git(project, 'branch', 'develop');
  git(project, 'switch', '-q', '-c', 'feature/x');

  outside = initRepo(tempDir());
  git(outside, 'remote', 'add', 'origin', 'git@github.com:other/product.git');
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

  test('reads the command behind programs that run another one, with their options', () => {
    expect('deny', [
      'timeout 60 git push --force', 'timeout -k 5 -s KILL 60 git push --force', 'sudo -E git push origin main', 'sudo -u deploy git push --force', 'nice -n 5 git reset --hard',
      'time -p git push --force', 'env -u GIT_TRACE -C . git push --force', 'nohup git push --force &', 'coproc git push --force', 'echo main | xargs -n 1 git push -f origin', 'xargs rm -rf .claude < list.txt',
    ]);
    expect('allow', ['timeout 60 git status', 'sudo -n true', 'env', 'xargs', 'time', "rm 'notes[z-a].txt'"]);
    expectPowerShell('deny', ['sudo git push --force']);
  });

  test('reads command substitutions, also inside double quotes', () => {
    expect('deny', ['echo "$(git push --force)"', 'OUT="`git push --force`"', 'git push origin $(git rev-parse HEAD):main', 'git push origin "$(git rev-parse HEAD):develop"', 'git push origin "$(git log -1 --format=%h:%s):main"', 'echo "a $(echo "b $(git push --force)") c"']);
    expect('allow', [
      'git commit -m "costs $(echo 5) (five)"', 'git commit -m "says \\`git push --force\\` in it"', "git commit -m '$(git push --force)'", 'echo $((1 + 2)) && git push origin feature/x',
      `git commit -m "$(cat <<'EOF'\nit's (a) \`git push --force\` note)\nEOF\n)" && git push origin feature/x`,
    ]);
  });

  test('a cd inside a subshell, a pipe or a background job ends with it', () => {
    expect('deny', [`(cd '${outside}' && git status); git push --force`, `cd '${outside}' | cat; git push --force`, `cd '${outside}' & git push --force`, `echo "$(cd '${outside}')"; git reset --hard`]);
    expect('allow', [`(cd '${outside}' && git push --force)`, `echo "$(cd '${outside}' && git push --force)"`]);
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

// Merging pull requests is in merge.test.mjs.
describe('gh', () => {
  test('denies re-runs and repository changes, and leaves the rest of gh alone', () => {
    expect('deny', ['gh run rerun 123', 'gh workflow run deploy.yml', 'gh repo delete owner/name --yes', 'gh repo edit --visibility public']);
    expect('allow', ['gh pr create --base develop --title x --body y', 'gh pr view 12 --json files', 'gh run watch 123 --exit-status']);
  });
});

describe('without a lock', () => {
  test('every rule applies, since nothing says that this is a product', () => {
    const bare = initRepo(tempDir());
    for (const command of ['git push --force', 'git push origin main', 'git reset --hard', 'gh run rerun 123']) {
      assert.equal(runHook(bare, 'Bash', { command }).permissionDecision, 'deny', command);
    }
  });
});

describe('GitHub MCP tools', () => {
  const repo = { owner: 'owner', repo: 'name' };
  const writes = (branch) => ({
    push_files: { ...repo, branch, files: [{ path: 'src/page.txt', content: 'v2\n' }], message: 'x' },
    create_or_update_file: { ...repo, branch, path: 'src/page.txt', content: 'v2\n', message: 'x' },
    delete_file: { ...repo, branch, path: 'src/page.txt', message: 'x' },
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
      'rm -rf .claude', 'rm -rf .claude/skills', 'rm .claude/skills/*/SKILL.md', "rm -rf '[z-a]' .claude", 'rm -rf .github', 'rm -rf .', 'rm -rf ./.claude/hooks',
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

describe('the product profile', () => {
  let product;
  before(() => {
    product = productRepository();
  });

  const run = (command, tool = 'Bash') => runHook(product, tool, { command });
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

  test('denies GitHub MCP writes to main or develop, naming the procedure that changes them', () => {
    const github = (name, input) => runHook(product, `mcp__github__${name}`, { owner: 'owner', repo: 'name', ...input });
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

describe('a product with its own branch names', () => {
  let product;
  before(() => {
    product = productRepository({ 'staging-branch': 'staging', 'production-branch': 'release' }, ['release', 'staging']);
  });

  const run = (command) => runHook(product, 'Bash', { command });

  test('protects the branches named at install, and no longer main and develop', () => {
    for (const command of ['git push origin staging', 'git push origin HEAD:release', 'git push origin :staging', 'git push origin --delete release']) {
      assert.equal(run(command).permissionDecision, 'deny', command);
    }
    for (const command of ['git push origin develop', 'git push origin main', 'git push origin feature/x']) assert.equal(run(command).permissionDecision, 'allow', command);
    assert.match(run('git push --all').permissionDecisionReason, /also changes release and staging/);
    for (const [branch, procedure] of [['staging', /ship-to-staging/], ['release', /release, hotfix/]]) {
      git(product, 'switch', '-q', branch);
      try {
        const result = run('git push');
        assert.equal(result.permissionDecision, 'deny', branch);
        assert.match(result.permissionDecisionReason, procedure, branch);
      } finally {
        git(product, 'switch', '-q', 'feature/x');
      }
    }
    const write = (branch) => runHook(product, 'mcp__github__create_or_update_file', { owner: 'owner', repo: 'name', branch, path: 'src/page.txt', content: 'v2\n', message: 'x' });
    assert.equal(write('staging').permissionDecision, 'deny');
    assert.match(write('release').permissionDecisionReason, /release, hotfix/);
    assert.equal(write('develop').permissionDecision, 'allow');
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
