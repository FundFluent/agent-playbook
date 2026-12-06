// Runs before a deploy and checks that every commit since the last successful deploy reached the branch
// through a merged pull request into it. Checking only HEAD is not enough: a direct push followed by a
// normal publish would carry the direct push along unchecked.
//
// It walks first parents only, which follows the branch's own history: the merge commits when pull
// requests are merged with a merge commit, the new commits when they are squashed or rebased.
import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

import { UsageError } from './util.mjs';

// GitHub can take a few seconds to link a fresh merge commit to its pull request.
const ATTEMPTS = 3;

function deployWorkflow(env) {
  const match = /\/\.github\/workflows\/([^@]+)@/.exec(env.GITHUB_WORKFLOW_REF ?? '');
  return match?.[1] ?? env.GITHUB_WORKFLOW;
}

export async function deployGuard({ since, base = 'main', cwd = process.cwd(), env = process.env, retryDelayMs = 5000, log = console.log } = {}) {
  const repo = env.GITHUB_REPOSITORY;
  if (!repo) throw new UsageError('GITHUB_REPOSITORY is not set. Run deploy-guard in GitHub Actions, or set it to <owner>/<name>.');
  const run = (command, ...args) => execFileSync(command, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

  let from = since;
  if (!from) {
    const workflow = deployWorkflow(env);
    if (!workflow) throw new UsageError('Cannot tell which workflow deploys. Run deploy-guard in GitHub Actions, or pass --since <sha>.');
    const runs = JSON.parse(run('gh', 'run', 'list', '--repo', repo, '--workflow', workflow, '--branch', base, '--status', 'success', '--limit', '1', '--json', 'headSha') || '[]');
    from = runs[0]?.headSha;
  }

  let commits;
  if (from) {
    try {
      run('git', 'merge-base', '--is-ancestor', from, 'HEAD');
    } catch {
      log(`deploy-guard: the last deploy (${from.slice(0, 7)}) is not in the history of HEAD, so the history of ${base} was rewritten. Ask the engineering team before deploying.`);
      return 1;
    }
    commits = run('git', 'rev-list', '--first-parent', `${from}..HEAD`).split('\n').filter(Boolean);
    log(`deploy-guard: ${commits.length} commit(s) on ${base} since the last deploy (${from.slice(0, 7)})`);
  } else {
    commits = [run('git', 'rev-parse', 'HEAD')];
    log('deploy-guard: no earlier successful deploy found, so only HEAD is checked');
  }

  const mergedPullRequest = async (sha) => {
    for (let attempt = 1; ; attempt += 1) {
      const pulls = JSON.parse(run('gh', 'api', `repos/${repo}/commits/${sha}/pulls`) || '[]');
      const pull = pulls.find((candidate) => candidate.merged_at && candidate.base?.ref === base);
      if (pull || attempt === ATTEMPTS) return pull ?? null;
      await sleep(retryDelayMs);
    }
  };

  const failures = [];
  for (const sha of commits) {
    const subject = run('git', 'log', '-1', '--format=%s', sha);
    const pull = await mergedPullRequest(sha);
    if (pull) {
      log(`  ok    ${sha.slice(0, 7)}  #${pull.number}  ${subject}`);
    } else {
      failures.push(sha);
      log(`  FAIL  ${sha.slice(0, 7)}  ${subject}`);
    }
  }

  if (failures.length > 0) {
    log(`deploy-guard: ${failures.length} commit(s) reached ${base} without a merged pull request into ${base}, so this deploy stops here. Ask the engineering team; the usual fix is a pull request that reverts the commit or brings it through review.`);
    return 1;
  }
  log('deploy-guard: every commit came from a merged pull request.');
  return 0;
}
