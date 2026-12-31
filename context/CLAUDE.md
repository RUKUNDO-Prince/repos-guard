# Repo guard — Claude Code project memory

@AGENTS.md

This file is loaded through the root stub `CLAUDE.md` (`@context/CLAUDE.md`). Project knowledge lives in this folder (read on demand, see README.md); private deployment notes in `../CONTEXT.local.md`.

## Commands
| Task | Command |
|---|---|
| Fixture tests | `node test/fixtures.mjs` |
| Syntax check | `node --check guard/repo-guard.mjs && node --check runner/sweep.mjs` |
| Read-only scan of a clone | `node <path>/guard/repo-guard.mjs --all [rev]` from inside the clone |
| Hosted sweep dry run (details printed) | `GUARD_VERBOSE=1 GUARD_DRY_RUN=1 GUARD_REPOS='[{"slug":"owner/repo","defaultBranch":"main"}]' node runner/sweep.mjs` |
| Run the hosted sweep now | `gh workflow run sweep.yml -R RUKUNDO-Prince/repos-guard` |

Node 24 locally: `export PATH=~/.nvm/versions/node/v24.15.0/bin:$PATH`.
