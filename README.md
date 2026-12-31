# repos-guard

A hosted runner for the **repo guard**: it protects private repositories against the force-push supply-chain worm (PolinRider-style malware that rewrites the latest commit of a branch with an obfuscated payload and force-pushes it).

On a schedule, GitHub Actions in this public repository (free, unlimited minutes) sweeps **every branch of every protected repository** with [`guard/repo-guard.mjs`](guard/repo-guard.mjs). An infected branch is rolled back to its newest clean previous tip, and the details are reported in a grouped `repo-guard` issue inside that repository.

It runs here instead of in each repository so that it keeps working when a repository's own Actions is unavailable (billing, minutes, a deleted workflow).

## What it detects
Packed or whitespace-hidden code in build configs, extension-less payloads run from npm scripts (`node init && …`), hex/base64/char-code loaders, invisible Unicode and bidi controls, code pushed below blank lines, files that are not what their extension claims, auto-run hooks (VS Code tasks, devcontainers, coding-agent configs, husky, git hooks), pipe-to-shell installers, secret-dumping workflows, scripts in SVGs, and known dead-drop hosts. The guard never runs code from the repositories it scans; everything is read through git.

## Security model
- **No private information in this repository.** The list of protected repositories (`GUARD_REPOS`) and the access token (`GUARD_TOKEN`) are encrypted Actions secrets.
- **Logs are public, so they contain counts only** — no repository names, branches, paths or findings.
- **Only scheduled and manual runs.** The workflow has no `pull_request` trigger, so code from outside contributors never runs with the secrets.
- No cache: private code is fetched into a temporary directory and deleted at the end of each run.

## Setup
| Secret | Value |
|---|---|
| `GUARD_TOKEN` | A token with **contents: write** and **issues: write** on every protected repository (classic PAT with `repo` scope, or a fine-grained token per owner). |
| `GUARD_REPOS` | JSON array, e.g. `[{"slug":"owner/repo","defaultBranch":"main"}]` |

Run once by hand: **Actions → Repo guard sweep → Run workflow**. Locally (details printed): `GUARD_VERBOSE=1 GUARD_DRY_RUN=1 GUARD_REPOS='[...]' GH_TOKEN=... node runner/sweep.mjs`.

## Limits
- GitHub's own schedules are best effort (runs 4.5 to 8 hours apart were measured), so each run sweeps every 5 minutes for about an hour and then starts the next run itself; the schedule only restarts the chain if it breaks ([operations](context/5-operations.md#reliable-trigger-self-chaining-d16)).
- Detection and rollback happen *after* a push lands; nothing on GitHub's free plan can refuse a push to a private repository.

## Developing
The project context for contributors and coding agents is in [`context/`](context/README.md): overview and threat model, architecture and decisions, detection rules, remediation, operations, and status. Run the fixture tests with `node test/fixtures.mjs`. The files installed into each protected repository are in [`templates/`](templates/).
