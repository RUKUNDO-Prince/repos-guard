# 5. Operations

## Deployment layers
| Layer | Runs on | Latency | Depends on | Gap it covers |
|---|---|---|---|---|
| Pre-commit hook | Developer machine | Before the commit exists | Hook enabled per clone (`git config core.hooksPath .githooks`); bypassable with `--no-verify` | Stops clean machines from committing a payload they pulled |
| In-repo workflow | Protected repository's GitHub Actions | Seconds after a push; sweep every 3 hours (`17 */3 * * *`) | That organisation's Actions billing and minutes | Fastest rollback |
| Hosted sweep | This public repository's Actions (free, unlimited) | About 5 minutes (self-chaining runs, [below](#reliable-trigger-self-chaining-d16)) | `GUARD_TOKEN` valid; repository listed in `GUARD_REPOS` | Blocked billing, deleted workflows, missed pushes |

The protected repositories, their default branches and which layers each has are listed in `../CONTEXT.local.md` (gitignored).

## Installing the guard in a repository
1. Copy `guard/repo-guard.mjs` to `.github/guard/repo-guard.mjs`, and `templates/.github/workflows/repo-guard.yml` and `templates/.githooks/pre-commit` to the same paths; commit to the default branch.
2. In each clone: `git config core.hooksPath .githooks`.
3. Add `{"slug":"owner/repo","defaultBranch":"<branch>"}` to the `GUARD_REPOS` secret of this repository (`gh secret set GUARD_REPOS -R RUKUNDO-Prince/repos-guard`; the secret cannot be read back, so keep the full list in `CONTEXT.local.md` and paste the whole array).
4. If that organisation's Actions cannot run, disable the in-repo workflow to stop failure e-mails: `gh workflow disable repo-guard.yml -R owner/repo` (re-enable with `gh workflow enable`).

## Hosted sweep
- Workflow `.github/workflows/sweep.yml`: triggers `schedule` (`*/5 * * * *`, backstop) and `workflow_dispatch` only (D10); each run sweeps every 5 minutes for 55 minutes and starts the next run ([Reliable trigger](#reliable-trigger-self-chaining-d16)); `concurrency` prevents overlapping runs; 75-minute job timeout.
- Configures git to use `GUARD_TOKEN` through an `insteadOf` URL rewrite, masked in logs, and identifies commits as `repo-guard[bot]`.
- `runner/sweep.mjs` creates one temporary bare mirror per repository, fetches all branch tips with `--depth=1`, runs the guard with `EVENT_NAME=schedule`, deletes the mirror, and prints only `repo N/M: X branches checked, Y flagged` plus a summary (D09). The run fails (red) when malware could not be removed or a repository could not be checked.
- Keepalive: GitHub pauses scheduled workflows in public repositories after 60 days without activity; the workflow makes an empty commit when the last commit is older than 45 days.
- `GUARD_REMOTE_TEMPLATE` (for example `file:///tmp/remotes/{slug}.git`) points the runner at local test remotes; `GUARD_VERBOSE=1` prints details locally and must never be set in the workflow.

## Reliable trigger (self-chaining, D16)
GitHub treats the `*/5` cron as a request only: scheduled runs were measured 4.5 to 8 hours apart on 29-31 December 2026, while `workflow_dispatch` runs start within seconds. The sweep therefore keeps itself going, with no outside scheduler:

1. Each run loops: one sweep every 5 minutes (start to start) for 55 minutes (`LOOP_MINUTES`, `INTERVAL_SECONDS`). A failed sweep does not stop the loop; the run ends red if any sweep failed.
2. At the end (even after a failure or a step timeout) the step **Start the next run** dispatches the next run of `sweep.yml` with the workflow's own `GITHUB_TOKEN` (`actions: write`). `workflow_dispatch` is one of the events that `GITHUB_TOKEN` may trigger.
3. It first checks for another run that is queued or running; if one exists it does not dispatch, so a cron or manual run never creates a second chain. `concurrency` queues at most one run behind the current one.
4. The cron stays as a backstop: if the chain breaks (GitHub outage, dispatch refused), the next scheduled run restarts it, hours later at worst.
5. Stop the chain: set the repository variable `SWEEP_CHAIN` to `off` (`gh variable set SWEEP_CHAIN -b off -R RUKUNDO-Prince/repos-guard`) and let the current run finish, or disable the workflow. Restart: delete the variable and run `gh workflow run sweep.yml -R RUKUNDO-Prince/repos-guard`.
6. Check: `gh run list -R RUKUNDO-Prince/repos-guard --workflow sweep.yml` should show one run in progress and a new run about every hour; inside a run's log each sweep is a group named `Sweep N at HH:MM:SSZ`.

Trade-off: a job is running around the clock on GitHub's public-repository runners (about 24 runs a day). If GitHub limits that, the guard falls back to cron timing; the in-repo guards are unaffected.

## Secrets (this repository)
| Secret | Value |
|---|---|
| `GUARD_REPOS` | JSON array `[{"slug":"owner/repo","defaultBranch":"main"}, …]` |
| `GUARD_TOKEN` | Classic personal access token with `repo` and `workflow` scopes, from an account with write access to every protected repository. `workflow` is required when a rollback rewrites commits that touch `.github/workflows`. Organisations with SSO or token policies must authorise it. When it expires, every repository reports "could not be checked" and the run turns red. |

Default workflow token permission of this repository is read-only; only the keepalive step writes.

## Commands
| Task | Command |
|---|---|
| Fixture tests | `node test/fixtures.mjs` |
| Syntax check | `node --check guard/repo-guard.mjs && node --check runner/sweep.mjs` |
| Read-only scan of a local clone | `node <path>/guard/repo-guard.mjs --all [rev]` from inside the clone |
| Hosted sweep dry run with details | `GUARD_VERBOSE=1 GUARD_DRY_RUN=1 GUARD_REPOS='[…]' node runner/sweep.mjs` (uses your local git/gh login) |
| Run the hosted sweep now | `gh workflow run sweep.yml -R RUKUNDO-Prince/repos-guard` |
| Watch the latest sweep | `gh run list -R RUKUNDO-Prince/repos-guard --limit 1` then `gh run view <id> --log` |
| In-repo guard runs of a repository | `gh run list -R owner/repo --workflow repo-guard.yml` |
| Open incidents of a repository | `gh issue list -R owner/repo --label repo-guard` |

## Releasing a guard change
1. Change `guard/repo-guard.mjs`; add fixtures for the new attack **and** the nearest legitimate pattern; `node test/fixtures.mjs` must pass.
2. Scan real clean clones read-only with `--all` using the old and the new guard; any new finding on clean code is a false positive to fix first (D06).
3. Commit to this repository: the hosted sweep uses it from its next run.
4. Copy the identical file to `.github/guard/repo-guard.mjs` on the default branch of every protected repository with an in-repo guard (list in `CONTEXT.local.md`). If a push to that branch deploys, put `[skip ci]` in the commit message. Pushing a guard edit to a default branch opens a `guard-changed` notice there, which is expected.
5. Update [6-status.md](6-status.md): tests run, change log.
