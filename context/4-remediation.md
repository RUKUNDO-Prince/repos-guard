# 4. Remediation

Status: implemented (v2). Code: `localMode()`, `pushMode()`, `sweepMode()`, `firstInfectedCommit()`, `restore()`, `openIssue()`, `report()` in `guard/repo-guard.mjs`.

## Modes
| Mode | Invoked by | Scans | On a finding |
|---|---|---|---|
| `--staged` | Pre-commit hook | The index | Prints findings, exits 1 (commit refused) |
| `--all [rev]` | By hand, CI on pull requests | Every file at `rev` (default HEAD) | Prints findings, exits 1 |
| `push` | In-repo workflow, `EVENT_NAME=push` | Files changed in `BEFORE..AFTER` (diff-aware against `BEFORE`) | Rolls the branch back, reports, exits 1 |
| `sweep` | Schedule or manual, `EVENT_NAME=schedule` / `workflow_dispatch`; hosted runner | Every branch tip in full | Restores the newest clean previous tip, reports, exits 1 |

Environment for push and sweep: `EVENT_NAME`, `BRANCH`, `BEFORE`, `AFTER`, `FORCED`, `ACTOR`, `REPO`, `DEFAULT_BRANCH`, `GH_TOKEN`. With `GUARD_DRY_RUN=1` nothing is pushed and no issue is opened; the output says what would have happened ("would roll … back to …").

## Push mode
1. Scan the pushed range. Clean → exit 0. A force-push that is clean still opens a `force-push:<actor>` notice.
2. Infected → `firstInfectedCommit(BEFORE, AFTER)` finds the oldest commit whose own changes introduce a finding. A commit that deletes a guard file counts. The rollback target is its parent, or `BEFORE` for a rewritten tip.
3. `restore()` (below), then `report()`, then exit 1.
4. A push to the default branch that edits the guard opens a `guard-changed` notice; a push that deletes a guard file is itself a finding.

## Sweep mode
1. For every branch tip, run a full scan (no base, so diff-aware checks are skipped).
2. For an infected tip, read GitHub's push log (`gh api repos/{repo}/activity?ref=…`) and walk previous tips newest first until one scans clean.
3. Restore to it. If none is found, leave the branch untouched and report "NOT removed": older history may hold infections that were already cleaned, so a human decides.
4. The sweep is the backstop for a push that also deleted or edited the in-repo workflow on its own branch, for pushes missed while Actions was down, and for repositories whose own Actions cannot run.

## Rollback (`restore`, D08)
- `git push --force-with-lease=refs/heads/<branch>:<observed tip> origin <target>:refs/heads/<branch>`: refuses if the branch moved since it was read, so a legitimate push that lands in between is never overwritten blindly.
- If the force-push is refused (protected branch, race), commit the clean target tree on top of the current tip instead, which removes the payload without rewriting history.
- Commits removed from the branch are listed by SHA in the issue: legitimate work pushed on top of an infection can be recovered.

## Incident reporting (`openIssue`, D12)
- Each event becomes a GitHub issue in the protected repository with label `repo-guard` (created if missing) and the title suffix ` [group]`.
- If an open issue with that suffix exists, the event is added as a comment, so watchers get one e-mail thread per incident rather than one issue per branch. Closing the issue starts a new thread on the next event. An infection that could not be removed is reported once per branch and tip, not on every sweep.
- Groups: `malware:<actor>` (removed), `malware-not-removed:<actor>` (needs a human), `force-push:<actor>`, `guard-changed`.
- Issue body: branch, pushing account, infected tip, restored commit, action taken, findings, commits removed, and what to do (treat the pushing account and machine as compromised).
- Exit code is non-zero whenever malware was found, so the run shows red even after a successful rollback (deliberate).

## Tamper resistance
- **In-repo workflow runs the default branch's guard (D11):** the pushed commit cannot weaken the check that inspects it; installing or building the checked-out tree is forbidden in the workflow.
- **Guard deletion is a finding;** guard edits on the default branch are announced.
- **Hosted sweep has its own guard copy** (this repository): editing or deleting a protected repository's workflow, or that organisation's Actions billing failing, does not stop it.
- **Re-infection** is handled by repetition: every push triggers the in-repo guard, and every hosted sweep re-checks all branches.
