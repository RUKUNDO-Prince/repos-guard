# 6. Project status

Last updated: 31 December 2026. This file records what is **verified**, not what is intended.

## What exists (verified 2026-12-31)
| Component | State |
|---|---|
| Guard v2.1 (`guard/repo-guard.mjs`) | Implemented; identical copy on the default branch of every protected repository (2026-12-31) |
| In-repo workflow and hook (`templates/`) | Installed; active where the organisation's Actions runs, disabled where billing is blocked (D13) |
| Hosted sweep | Running since 2026-12-29; self-chaining every 5 minutes since 2026-12-31 (D16), before that 4.5 to 8 hours apart on GitHub's cron; first run checked every protected repository listed in `GUARD_REPOS` and every branch, all clean, no errors; full log contained counts only |
| Fixture suite (`test/fixtures.mjs`) | 46 cases, all passing |

## Test results
| Suite | Result |
|---|---|
| `node test/fixtures.mjs` (2027-01-01) | **47 / 47 pass**, including a new case: two branches infected by the same pusher in one sweep while GitHub's issue list lags give one incident issue (fails on the previous code) |
| `node test/fixtures.mjs` (2026-12-31, v2.1) | **46 / 46 pass**: the 27 v2 cases, plus scanning gaps, unforced guard deletion, and sweeps through the hosted runner against local bare remotes (rollback, refused force-push, no clean tip, report-once, ordinary build script) |
| Real-repository regression (2026-12-31, v2.1) | v2 and v2.1 compared in sweep mode on scratch mirrors of 28 local clones: identical findings. Two of the clones were scanned at HEAD only |
| `node test/fixtures.mjs` (2026-12-31, v2) | **27 / 27 pass**: clean baseline of legitimate patterns; every attack style in `--all` mode; push-mode dry runs for packed line added to existing source, guard deletion, git-URL dependency, `.gitignore` newly re-including `.env`, `.gitignore` newly hiding the guard, and an ordinary feature commit staying clean |
| Real-repository regression (2026-12-29) | v2 scanned all local clones of protected projects: no new findings compared with v1 on clean code; every branch of every protected repository scanned clean before the rollout |
| Infected-history check (2026-12-29) | v2 flagged all three known-infected branch tips from the 2026-12 wave (12, 11 and 4 findings) |
| Hosted runner end to end (2026-12-29) | Against a local bare remote with an infected force-push: branch rolled back to the clean commit, incident issue generated; dry run against real repositories printed counts only |
| Live (2026-12-30) | In-repo guard rolled back two re-infection waves, each within about one minute, and grouped them into one incident issue per repository |

## Known issues
| Issue | Impact | Status |
|---|---|---|
| Earlier commits of this public repository still contain project names in the guard's header | Readable in history | Open — removing them needs a history rewrite, the owner's decision |
| A quick second push can replace a queued in-repo run (`concurrency` keeps one pending run per branch), so the replaced push is not scanned on its own | Left to the next sweep | Open |
| Hosted runner fetches tips with `--depth=1` | Restore relies on GitHub's push log; a tip missing from the log falls back to a clean-tree commit | Accepted; see roadmap |
| GitHub starts scheduled runs late: 4.5 to 8 hours apart was measured on 29-31 December 2026 | Repositories with blocked Actions were exposed for hours | Resolved 2026-12-31 by self-chaining (D16); cron kept as backstop |
| Some protected repositories still run an older "Malware scan" workflow | Duplicate scanning; fails where billing is blocked | Open — decide whether to retire |

## Roadmap (Proposed)
1. **External trigger** for the hosted sweep.
2. **Faster hosted detection:** organisation webhook → `repository_dispatch` to this repository, so the hosted check runs within seconds of a push instead of on the next cron tick.
3. **Auto-discovery (D15):** sweep every repository the token can write to, with an exclude list, instead of a manual `GUARD_REPOS`.
4. **Smarter sweep depth:** fetch with `--shallow-since` so older clean tips can be chosen without relying only on the push log.
5. **New ecosystems:** deeper Python coverage (`pyproject` build hooks), `.npmrc`/`.yarnrc` registry swaps, `postinstall` payloads, Gradle/Maven build scripts with network calls, Git LFS pointer abuse.

## Change log
| Date | Change |
|---|---|
| 2027-01-01 | Incident grouping fix: an issue opened earlier in the same run is reused by its number instead of looked up in GitHub's issue list, which lags a few seconds (two issues per incident were seen in two repositories on 2026-12-30); old `Malware scan` workflows disabled where Actions billing is blocked; old guard issues closed |
| 2026-12-31 | Hosted sweep self-chains: 5-minute sweeps inside each run, next run dispatched with `GITHUB_TOKEN`, single-chain check, `SWEEP_CHAIN=off` stop switch (D16); outside scheduler no longer needed |
| 2026-12-31 | v2.1: sweep no longer flags ordinary `node x.js && …` scripts; non-ASCII names, code over 2 MB, Python, Vue, Svelte and Astro scanned; unforced guard deletion rolled back; unresolved tips reported once; branch names encoded in the push-log query; neutral header; actions moved to v5 and pinned by SHA; sweep fallback documentation corrected |
| 2026-12-31 | Context folder written; fixture suite recovered into `test/`, `.gitignore` cases moved to push mode (27/27); per-repo files added under `templates/`; in-repo workflow disabled where Actions billing is blocked (D13) |
| 2026-12-30 | Two re-infection waves rolled back automatically within about a minute each |
| 2026-12-29 | Hosted sweep added to this repository (D09, D10); local launchd watcher tried and removed (D14); v2 revision (magic families, diff-aware `.gitignore`, grouped incident issues) rolled out to every protected repository |
| 2026-12 | v2: `node init`/bare-node scripts, extension-less root payloads, decoder loaders, invisible Unicode and bidi, blank-line padding, wider auto-run configs, pipe-to-shell, secret-dumping workflows, SVG scripts, URL/git dependencies, diff-aware packed-line check, guard-deletion check |
| 2026-10 | v1: whitespace padding, long lines, escape runs, dead-drop hosts, editor folder-open tasks, fake fonts; push rollback and 3-hourly sweep in each repository |
