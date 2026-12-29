#!/usr/bin/env node
/**
 * Hosted repo-guard sweep. Runs on GitHub Actions in this PUBLIC repository
 * (free, unlimited minutes) and protects PRIVATE repositories elsewhere.
 *
 * For every repository listed in the GUARD_REPOS secret it fetches every
 * branch tip (shallow, into a temporary bare mirror) and runs the repo guard's
 * sweep: infected branches are rolled back to their newest clean previous tip
 * and reported in that repository's grouped incident issue.
 *
 * PUBLIC LOGS: this repository's Actions logs are readable by anyone, so this
 * script prints counts only — never repository names, branch names, file
 * paths or findings. Details live in the issues inside each private repo.
 *
 * Env:
 *   GUARD_REPOS  JSON: [{"slug":"owner/repo","defaultBranch":"main"}, ...]  (secret)
 *   GH_TOKEN     token with contents + issues write on those repos           (secret)
 *   GUARD_DRY_RUN=1  report what would happen without pushing or opening issues
 *   GUARD_VERBOSE=1  print details (NEVER set this in the public workflow)
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GUARD = join(dirname(fileURLToPath(import.meta.url)), '..', 'guard', 'repo-guard.mjs');
const VERBOSE = process.env.GUARD_VERBOSE === '1';
const detail = msg => VERBOSE && console.log(`  ${msg}`);

let repos;
try {
  repos = JSON.parse(process.env.GUARD_REPOS ?? '');
  if (!Array.isArray(repos) || !repos.length) throw new Error('empty');
} catch {
  console.error('GUARD_REPOS secret is missing or not a JSON array — nothing to protect.');
  process.exit(1);
}

const git = (cwd, args, timeout = 300_000) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    timeout,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    maxBuffer: 64 * 1024 * 1024,
  }).trim();

const work = mkdtempSync(join(tmpdir(), 'guard-'));
const totals = { repos: 0, branches: 0, clean: 0, rolledBack: 0, notRemoved: 0, errors: 0 };

repos.forEach((r, i) => {
  const label = `repo ${i + 1}/${repos.length}`;
  const dir = join(work, String(i));
  try {
    git(work, ['init', '-q', '--bare', dir]);
    // GUARD_REMOTE_TEMPLATE is for local tests only (e.g. file:///tmp/remotes/{slug}.git).
    const url = (process.env.GUARD_REMOTE_TEMPLATE ?? 'https://github.com/{slug}.git').replace('{slug}', r.slug);
    git(dir, ['remote', 'add', 'origin', url]);
    git(dir, ['fetch', '-q', '--depth=1', 'origin', '+refs/heads/*:refs/remotes/origin/*'], 900_000);
    const res = spawnSync('node', [GUARD], {
      cwd: dir,
      encoding: 'utf8',
      timeout: 20 * 60_000,
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
        EVENT_NAME: 'schedule',
        REPO: r.slug,
        DEFAULT_BRANCH: r.defaultBranch ?? 'main',
      },
    });
    const out = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
    const branches = (out.match(/: (clean|INFECTED)$/gm) ?? []).length;
    const clean = (out.match(/: clean$/gm) ?? []).length;
    const rolledBack = (out.match(/force-pushed .* back to|pushed \w+ on top restoring|would roll/g) ?? []).length;
    const notRemoved = (out.match(/^FAILED/gm) ?? []).length;
    totals.repos++;
    totals.branches += branches;
    totals.clean += clean;
    totals.rolledBack += rolledBack;
    totals.notRemoved += notRemoved;
    if (res.status !== 0 && branches === clean) totals.errors++;
    console.log(`${label}: ${branches} branches checked, ${branches - clean} flagged`);
    detail(`${r.slug}\n${out.trim().split('\n').join('\n  ')}`);
  } catch (err) {
    totals.errors++;
    console.log(`${label}: could not be checked`);
    detail(`${r.slug}: ${(err.stderr || err.message || '').toString().split('\n')[0]}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
rmSync(work, { recursive: true, force: true });

console.log(
  `\nSummary: ${totals.repos} repos, ${totals.branches} branches, ${totals.clean} clean, ` +
    `${totals.rolledBack} rolled back, ${totals.notRemoved} NOT removed, ${totals.errors} errors.`
);
if (totals.rolledBack || totals.notRemoved) {
  console.log('Details are in the "repo-guard" issues of the affected private repositories.');
}
// Red run = something needs a human (malware that could not be removed, or a repo that could not be checked).
process.exitCode = totals.notRemoved || totals.errors ? 1 : 0;
