# Repo guard — project context

The **repo guard** protects GitHub repositories against force-push supply-chain worms: it detects malware injected into a branch and rolls the branch back to its last clean commit automatically. This repository (**repos-guard**, public) holds the canonical guard, the hosted runner that sweeps every protected repository on a schedule, the files installed into each protected repository, the tests and this context.

> **Public repository.** No protected-repository names, organisations, attacker accounts, tokens or findings are written here. Those live in the encrypted Actions secrets and in the gitignored `CONTEXT.local.md` at the repository root.

## Repository layout
| Path | Contents |
|---|---|
| `guard/repo-guard.mjs` | The guard: one dependency-free Node ESM file, canonical copy |
| `runner/sweep.mjs` | Hosted runner: sweeps every repository listed in `GUARD_REPOS` |
| `.github/workflows/sweep.yml` | Hosted sweep: 5-minute sweeps in self-chaining runs, cron backstop, keepalive |
| `templates/` | Files installed into each protected repository: in-repo workflow and pre-commit hook |
| `test/fixtures.mjs` | Fixture suite: every attack style and every legitimate pattern that must stay clean |
| `context/` | This context folder |
| `CONTEXT.local.md` | Private deployment notes (gitignored, local only) |

## The context folder

A living, version-controlled reference for humans and coding agents. Baseline: 31 December 2026.

| File | Responsibility |
|---|---|
| [1-overview.md](1-overview.md) | Purpose, threat model, scope, terminology |
| [2-architecture.md](2-architecture.md) | Components, data flow, design principles, decisions |
| [3-detection.md](3-detection.md) | Scanning pipeline and the complete rule catalogue |
| [4-remediation.md](4-remediation.md) | Modes, rollback, incident reporting, tamper resistance |
| [5-operations.md](5-operations.md) | Deployment layers, secrets, commands, releasing a change |
| [6-status.md](6-status.md) | Verified status, tests, known issues, roadmap, change log |

## Reading and maintenance
Start with overview and status; load only the sections a task needs. [AGENTS.md](AGENTS.md) defines agent behaviour. Keep threat and scope in the overview, rule details in detection, behaviour after a finding in remediation, how it runs in operations, and decisions and progress in status. Update cross-references when a shared rule changes; avoid copying sections between files.

Authority labels: **Communicated** = requirement stated by the project owner; **Decided** = explicit project direction; **Proposed** = working design not yet adopted; **Open** = needs a decision. If context and code disagree, establish whether the code is defective or the documentation stale, and record the resolution in [6-status.md](6-status.md).
