# 6. Project status

Last updated: 31 December 2026. This file records what is **verified**, not what is intended.

## What exists (verified 2026-12-31)
| Component | State |
|---|---|
| Guard v2 (`guard/repo-guard.mjs`, ~800 lines) | Implemented; identical copy installed on the default branch of every protected repository with an in-repo guard |
| In-repo workflow and hook (`templates/`) | Installed; active where the organisation's Actions runs, disabled where billing is blocked (D13) |
| Hosted sweep | Running every 5 minutes since 2026-12-29; first run checked every protected repository listed in `GUARD_REPOS` and every branch, all clean, no errors; full log contained counts only |
| Fixture suite (`test/fixtures.mjs`) | 27 cases, all passing |

## Test results
| Suite | Result |
|---|---|
| `node test/fixtures.mjs` (2026-12-31) | **27 / 27 pass**: clean baseline of legitimate patterns; every attack style in `--all` mode; push-mode dry runs for packed line added to existing source, guard deletion, git-URL dependency, `.gitignore` newly re-including `.env`, `.gitignore` newly hiding the guard, and an ordinary feature commit staying clean |
| Real-repository regression (2026-12-29) | v2 scanned all local clones of protected projects: no new findings compared with v1 on clean code; every branch of every protected repository scanned clean before the rollout |
| Infected-history check (2026-12-29) | v2 flagged all three known-infected branch tips from the 2026-12 wave (12, 11 and 4 findings) |
| Hosted runner end to end (2026-12-29) | Against a local bare remote with an infected force-push: branch rolled back to the clean commit, incident issue generated; dry run against real repositories printed counts only |
| Live (2026-12-30) | In-repo guard rolled back two re-infection waves, each within about one minute, and grouped them into one incident issue per repository |

## Known issues
| Issue | Impact | Status |
|---|---|---|
| The guard's header comment names projects where earlier waves were seen | The file is public here and copied into every repository | Open — generalise before the next release |
| Sweep-mode restore and the clean-tree fallback have no fixtures | Verified by hand only | Open |
| Hosted runner fetches tips with `--depth=1` | Restore relies on GitHub's push log; a tip missing from the log falls back to a clean-tree commit | Accepted; see roadmap |
| GitHub starts 5-minute schedules late under load | Detection window can exceed 5 minutes | Accepted |
| Some protected repositories still run an older "Malware scan" workflow | Duplicate scanning; fails where billing is blocked | Open — decide whether to retire |
| `actions/checkout@v4` / `setup-node@v4` target Node 20, now forced onto Node 24 by GitHub | Warning annotation only | Open — bump action versions |

## Roadmap (Proposed)
1. **Public-file hygiene:** neutral header comment in the guard; release to all repositories.
2. **Sweep fixtures:** mocked push log for sweep restore, forced clean-tree fallback, `malware-not-removed` path.
3. **Faster hosted detection:** organisation webhook → `repository_dispatch` to this repository, so the hosted check runs within seconds of a push instead of on the next cron tick.
4. **Auto-discovery (D15):** sweep every repository the token can write to, with an exclude list, instead of a manual `GUARD_REPOS`.
5. **Smarter sweep depth:** fetch with `--shallow-since` so older clean tips can be chosen without relying only on the push log.
6. **New ecosystems:** Python (`setup.py`, `pyproject` build hooks), `.npmrc`/`.yarnrc` registry swaps, `postinstall` payloads, Gradle/Maven build scripts with network calls, Git LFS pointer abuse.
7. **Update the Actions versions** in both workflows.

## Change log
| Date | Change |
|---|---|
| 2026-12-31 | Context folder written; fixture suite recovered into `test/`, `.gitignore` cases moved to push mode (27/27); per-repo files added under `templates/`; in-repo workflow disabled where Actions billing is blocked (D13) |
| 2026-12-30 | Two re-infection waves rolled back automatically within about a minute each |
| 2026-12-29 | Hosted sweep added to this repository (D09, D10); local launchd watcher tried and removed (D14); v2 revision (magic families, diff-aware `.gitignore`, grouped incident issues) rolled out to every protected repository |
| 2026-12 | v2: `node init`/bare-node scripts, extension-less root payloads, decoder loaders, invisible Unicode and bidi, blank-line padding, wider auto-run configs, pipe-to-shell, secret-dumping workflows, SVG scripts, URL/git dependencies, diff-aware packed-line check, guard-deletion check |
| 2026-10 | v1: whitespace padding, long lines, escape runs, dead-drop hosts, editor folder-open tasks, fake fonts; push rollback and 3-hourly sweep in each repository |
