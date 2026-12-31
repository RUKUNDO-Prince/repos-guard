# 2. Architecture

Status: implemented (v2, December 2026). See [3-detection.md](3-detection.md), [4-remediation.md](4-remediation.md) and [5-operations.md](5-operations.md).

## Components
```mermaid
flowchart LR
  Dev[Developer machine] -->|git commit| Hook[pre-commit hook<br/>guard --staged]
  Dev -->|git push| GH[(Protected repository<br/>on GitHub)]
  Worm[Infected machine] -->|force-push| GH
  GH -->|push event| WF[In-repo workflow<br/>guard push mode]
  GH -.->|every 3 h| WFS[In-repo workflow<br/>guard sweep mode]
  Cron[Hosted sweep<br/>this repo, scheduled] -->|shallow fetch| Mirror[Temp bare mirror]
  Mirror --> Sweep[guard sweep mode]
  WF -->|force-with-lease| GH
  WFS -->|force-with-lease| GH
  Sweep -->|force-with-lease| GH
  WF & WFS & Sweep -->|issue / comment| Issues[Incident issues<br/>in the protected repo]
```

| Component | Where it runs | Role |
|---|---|---|
| Guard (`guard/repo-guard.mjs`) | Anywhere with Node, git and gh | Scans git content; in push and sweep modes rolls back and reports |
| Pre-commit hook (`templates/.githooks/pre-commit`) | Developer machine | Refuses a commit that carries a payload |
| In-repo workflow (`templates/.github/workflows/repo-guard.yml`) | Protected repository's Actions | Push scan within seconds, sweep every 3 hours |
| Hosted runner (`runner/sweep.mjs` + `.github/workflows/sweep.yml`) | This public repository's Actions | Sweeps every protected repository with its own guard copy, every 5 minutes through self-chaining runs (D16), cron as backstop |

## Data flow of one check
1. Obtain the revisions: the pushed range (`BEFORE..AFTER`) in push mode, or every branch tip in sweep mode.
2. List the files to check and read their blobs through `git cat-file --batch`; the working tree is never used.
3. Run text rules, magic-byte checks, `package.json` analysis and diff-aware checks ([3-detection.md](3-detection.md)).
4. If anything is found in push or sweep mode, find the clean target, roll back, report, and exit non-zero ([4-remediation.md](4-remediation.md)).

## Design principles
- **Read, never run:** everything goes through git plumbing; the scanned code is data.
- **Shape over signature:** rules target what payloads must look like to work, so a re-obfuscated wave still matches.
- **Precision first:** a false positive in push or sweep mode rewrites a branch, so rules are scoped (`onlyIn`/`skipIn`, script-only rules, diff-aware checks) and proven on real clean code.
- **Defence in depth:** hook, in-repo workflow and hosted sweep cover each other's gaps (bypassed hook, blocked billing, deleted workflow, late cron).
- **Quiet but loud enough:** one incident issue per group, so watchers get one e-mail thread rather than one per branch; a run that finds malware is red even when the rollback succeeded.

## Decisions
| ID | Decision | Status |
|---|---|---|
| D01 | Detect and roll back after the push; no pre-receive blocking (not available on GitHub's free plan for private repositories) | Decided |
| D02 | The guard never executes, imports or installs repository content; all reads through git | Decided |
| D03 | One dependency-free Node ESM file, so it can be copied into any repository and audited at a glance | Decided |
| D04 | String signatures are assembled from fragments (`j(...)`) so the guard never matches its own source | Decided |
| D05 | Rules key on payload shape as well as known strings | Decided |
| D06 | A rule ships only with fixtures for the attack and the nearest legitimate pattern, plus a read-only scan of real clean clones showing no new findings | Decided |
| D07 | Patterns that exist legitimately in old history (`.gitignore` markers, packed lines in existing source, URL dependencies) are diff-aware: flagged only when a push adds them | Decided |
| D08 | Rollback with `git push --force-with-lease` against the observed tip; fall back to a clean-tree commit on top if refused; never plain `--force` | Decided |
| D09 | Hosted sweep runs from a public repository (free, unlimited Actions minutes); its logs show counts only | Decided (2026-12-29) |
| D10 | The hosted sweep workflow has only `schedule` and `workflow_dispatch` triggers, never pull-request triggers | Decided |
| D11 | The in-repo workflow loads the guard from the default branch, never from the pushed commit | Decided |
| D12 | Incidents are reported as GitHub issues grouped by `[group]` suffix; later events comment on the open issue | Decided |
| D13 | Where an organisation's Actions billing is blocked, its in-repo workflow is disabled and the hosted sweep covers it | Decided (2026-12-31) |
| D14 | A local always-on watcher (launchd) was rejected: protection must not depend on the owner's laptop | Decided (2026-12-29) |
| D15 | Protected repositories are listed manually in `GUARD_REPOS` | Decided; auto-discovery Proposed ([6-status.md](6-status.md)) |
| D16 | The hosted sweep keeps a 5-minute interval by self-chaining: each run loops sweeps for 55 minutes and dispatches the next run with `GITHUB_TOKEN`; no outside scheduler; cron only as a backstop | Decided (2026-12-31, owner direction) |
