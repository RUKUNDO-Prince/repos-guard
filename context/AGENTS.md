# Repo guard — agent instructions

Read [README.md](README.md) and [1-overview.md](1-overview.md) before substantial work, the relevant sections of [3-detection.md](3-detection.md) and [4-remediation.md](4-remediation.md) before changing the guard, and [6-status.md](6-status.md) before claiming what works. Read `../CONTEXT.local.md` when it exists: it lists the protected repositories.

- **This repository is public.** Never commit protected-repository or organisation names, attacker accounts, tokens, findings or code from a protected repository. Private facts go in `../CONTEXT.local.md`.
- **The guard never executes, imports or installs anything from a scanned repository.** It reads only through git. No `npm install`, no `require()` of repo files, no checkout-and-run (D02).
- **A false positive rewrites someone's branch.** Every new rule needs a fixture for the attack and for the nearest legitimate pattern, and a read-only `--all` scan of real clean clones showing no new findings, before it ships (D06).
- **Test push and sweep only with `GUARD_DRY_RUN=1` or throwaway local repositories.** Never run push or sweep mode by hand against a real repository.
- Keep the guard a single dependency-free file (D03); assemble string signatures from fragments with `j(...)` so the guard never matches itself (D04).
- The hosted runner prints counts only (D09); the sweep workflow never gets a `pull_request` or `pull_request_target` trigger (D10).
- Commit or push only when the user asks. No `Co-Authored-By` or AI/tool attribution in commits, pull requests or comments. Never rewrite or remove existing history unless the user explicitly asks.
- Report the tests actually run. Update [6-status.md](6-status.md) after meaningful changes.
