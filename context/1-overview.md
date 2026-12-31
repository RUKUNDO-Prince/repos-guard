# 1. Overview

## Purpose (Communicated)
Protect the project owner's GitHub repositories, private repositories across several organisations included, against supply-chain malware that spreads through contributors' machines and their GitHub credentials. The guard must catch new attack styles as they appear, remove infections automatically, and keep working when an organisation's GitHub Actions is unavailable (billing, minutes, a deleted workflow).

## Threat model
A worm running on a contributor's machine (the owner calls the family "PolinRider") uses that person's GitHub credentials to **rewrite the latest commit of a branch**, keeping the same author name, message and timestamp so it looks untouched, and **force-pushes** it. Anyone who then pulls, opens the folder in an editor, installs or runs the project executes the payload and becomes the next carrier.

Observed waves, 2026-10 to 2026-12:

| Technique | How it appears |
|---|---|
| Code hidden after whitespace | Obfuscated JavaScript appended after 200+ spaces in `eslint.config.mjs`, `next.config.*`, `tailwind.config.*` and other build configs |
| Disguised payload file | An extension-less root file (`init`) or a fake font (`public/fonts/*.woff2`, `*.ttf`) that is really JavaScript |
| npm script hijack | `"dev": "node init && next dev"`, also in `build` and `start`, so the payload runs on every start |
| Editor auto-run | A `.vscode/tasks.json` task with `runOn: folderOpen` that runs the payload with node, plus `task.allowAutomaticTasks: on` |
| Covering tracks | A `.gitignore` that ignores itself or the worm's push scripts, stops ignoring `.env`, or hides `.github` / `.githooks` |
| Re-infection | The same account force-pushes again minutes after a rollback, so protection has to be continuous |

The obfuscation changes every wave. Rules therefore key on the payload's **shape** (padding, huge lines, dense escapes, auto-run hooks, files that are not what their extension claims) as well as on known strings. Newer published techniques are covered pre-emptively: base64 and char-code `eval` loaders, invisible-Unicode and Trojan-Source payloads, blank-line padding, devcontainer and coding-agent auto-run configs, pipe-to-shell installers, secret-dumping CI workflows, scripts inside SVGs and dependencies fetched from URLs.

## Scope
In scope:
- Detection in git content: commits, pushes, branch tips, staged files.
- Automatic rollback of infected branches, and incident reporting through issues.
- Running independently of each protected repository's own Actions availability.

Out of scope:
- Account and access management: the owner handles collaborator access, revocations and credential rotation.
- Blocking a push before it lands. GitHub's free plan cannot refuse pushes to private repositories, because branch protection and pre-receive hooks need paid plans. The guard limits exposure to seconds (in-repo workflow) or to the next hosted sweep (minutes with a reliable trigger, hours on GitHub's own schedule; see [5-operations.md](5-operations.md#reliable-trigger)).
- Cleaning infected developer machines.

## Terminology
| Term | Meaning |
|---|---|
| Guard | `guard/repo-guard.mjs`, the scanner and remediator |
| Protected repository | A repository with the guard installed and/or listed in `GUARD_REPOS` |
| In-repo guard | The guard plus `repo-guard.yml` workflow and pre-commit hook inside a protected repository |
| Hosted sweep | The scheduled workflow in this repository that sweeps every protected repository |
| Finding | One rule match: file, optional line, rule name |
| Rollback | Moving a branch back to the commit before the infection (force-with-lease), or committing the clean tree on top |
| Incident issue | A `repo-guard`-labelled issue in the protected repository, one per group (for example per pushing account) |
| Diff-aware rule | A rule that flags only what a push adds compared with the previous tip |
