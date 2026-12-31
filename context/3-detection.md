# 3. Detection

Status: implemented (v2). Code: `scanFiles()`, `RULES`, `MAGIC`, `packageJsonFindings()` and `nodeTargets()` in `guard/repo-guard.mjs`. What happens after a finding: [4-remediation.md](4-remediation.md).

## Scanning pipeline
1. **File selection.** All changed files (push), all files at a revision (`--all`, sweep), or the index (`--staged`). Skipped: `node_modules/`, `.dart_tool/`, `build/`, `dist/`, `coverage/`, `Pods/`, `.symlinks/`, `*.min.*`, `package-lock.json`, `*.map`. A skipped file that an npm script runs is scanned anyway (`nodeTargets`).
2. **Blob reading.** Paths are listed NUL-separated (`-z`) so non-ASCII names are never quoted, and blobs are read by SHA through `git cat-file --batch`, so a revision is scanned without checking it out. A blob that cannot be read stops the scan with an error instead of counting as clean.
   Code is scanned at any size. Above 2 MB only these are relaxed: plain data files (`.json`, `.yml`, `.xml`, unless they are auto-run configs or workflows) and compiled extension-less root programs are skipped, and a media file with the wrong magic bytes is flagged only if its content is text.
3. **Classification.** A file is scanned as text if it has a text extension, sits under `.githooks/`, `.husky/` or `.devcontainer/`, or is an extension-less root file (`BARE_ROOT`) other than the usual ones (`LICENSE`, `README`, `Dockerfile`, `Makefile`, `Procfile`, `CODEOWNERS` and similar: `BARE_ROOT_OK`). Binary extensions get the magic-byte check.
4. **Rules.** Text files are tested against `RULES`. Each rule has a regex (or a whole-file `fileTest`) and optional `onlyIn` / `skipIn` path filters.
5. **Structural checks.** `package.json`, SVGs and diff-aware checks (below).
6. **Exemption.** `SIGNATURE_DOC` (`scan-for-malware.(c|m)?js`) skips signature rules only, because older scanners in some repositories carry the signatures as data.

### Path classes used by rules
| Class | Matches |
|---|---|
| `SCRIPTISH` | Build and lint configs (`*config.(c|m)?(j|t)s`), `.*rc.(c|m)?js`, root-level `*.js` — files that are never legitimately packed, eval'd or networked |
| `EDITOR_CONFIG` | `.vscode/{tasks,settings,launch}.json`, `*.code-workspace`, devcontainer configs, `.claude/settings(.local).json`, `.cursor/*.json`, `.mcp.json`, JetBrains run configs — files a tool can execute without a prompt |
| `AUTO_RUN` | `EDITOR_CONFIG` plus `.githooks/`, `.husky/` and `package.json` |
| `CODE` | `.js .jsx .ts .tsx .cjs .mjs .dart .py .pyw .sh .ps1 .vue .svelte .astro` |
| `WORKFLOW` | `.github/workflows/*.yml` |

## Rule catalogue
| Rule (as reported) | Scope | Catches |
|---|---|---|
| line longer than 3000 characters | `SCRIPTISH` | Packed payloads in configs (long lines are legitimate elsewhere: SVG paths, generated code) |
| code hidden after 200+ whitespace characters | all text | Payload pushed off-screen to the right |
| code pushed below 150+ blank lines | `CODE`, whole file | Payload pushed off-screen downwards |
| dense run of `\uXXXX` escapes | all text | Escaped string payloads |
| dense run of `\xXX` escapes | all text except Python (ordinary bytes literals) | Hex-escaped payloads |
| hex-indexed string decoder | all text | Obfuscator string-array decoders |
| global[short key] assignment | all text | Obfuscator globals |
| global i/r slot assignment | all text | Worm's global slots |
| global-object probe typical of obfuscators | `SCRIPTISH` | `Function("return this")` and similar |
| eval/Function of decoded data | all text | `eval(atob(…))`, `Function(Buffer.from(…))`, char-code loaders |
| exec/eval of decoded data in Python | `.py`, `.pyw` | `exec(base64.b64decode(…))`, `marshal`, `zlib`, `codecs`, `bytes.fromhex` loaders |
| long String.fromCharCode number list | all text | Char-code encoded payloads |
| huge base64 string literal | `SCRIPTISH` | Embedded encoded payloads |
| build/lint config evaluates code or calls the network | `SCRIPTISH` | Configs that fetch or eval at load time |
| blockchain-RPC dead-drop host | all text | C2 addresses read from blockchain RPC endpoints (incl. trongrid, aptoslabs, bsc-dataseed) |
| known malware dead-drop / paste host | all text | Paste and JSON hosts used to stage payloads (incl. npoint, jsonkeeper) |
| invisible Unicode run | all text | Payloads encoded in variation selectors or tag characters |
| zero-width character run | all text | Zero-width encoded payloads |
| bidirectional control character in code | `CODE`, skipping `public/`, `static/`, `assets/`, `vendor*/`, `third_party/`, `*.min.*` | Trojan Source |
| editor task set to run automatically when the folder is opened | `EDITOR_CONFIG` | `runOn: folderOpen` tasks |
| editor allowed to run automatic tasks without asking | `EDITOR_CONFIG` | `task.allowAutomaticTasks: on` |
| node run on a file that is not a script | all text | `node public/fonts/x.woff2` and similar |
| node run on an extension-less root file | all text | `node init` style launchers in hooks and configs |
| download piped straight into a shell | `AUTO_RUN` | `curl … \| sh` in hooks, editor configs, npm scripts |
| CI workflow dumps all secrets or posts to a capture host | `WORKFLOW` | `toJSON(secrets)`, webhook/capture hosts |

String signatures are assembled from fragments (`j(...)`, D04), so the guard's own source never matches.

## Binary files: magic-byte checks
A file whose extension claims a binary format must start with that format's magic bytes: `.woff2`, `.woff`, `.ttf`/`.otf`, `.eot` (magic at offset 34), `.png`, `.jpg`/`.jpeg`, `.gif`, `.ico`, `.webp`, `.pdf`, `.mp4`/`.m4v`/`.m4a`/`.mov`, `.mp3`, `.wasm`, `.zip`/`.jar`/`.apk`, `.gz`. `FAMILIES` accepts genuine siblings (a WebP or JPEG named `.png`, an OTF named `.ttf`), which real projects contain. A file that fails is reported as not being what its extension claims: the fake-font technique.

## SVG checks
An `.svg` is flagged if it is not really SVG, or contains `<script>`, `on…=` event handlers or `javascript:` URLs.

## package.json analysis
| Check | Applies |
|---|---|
| Any script runs `node <bare word>` (extension-less file) | Always |
| `node -e`/`--eval`/`-p` with `atob`, base64, `fromCharCode` or `eval(` | Always |
| A lifecycle or dev script now runs something before the real command (`node x && next dev`) | Diff-aware, needs a base. In a sweep the target file is still scanned with the strict rules |
| New dependency installed from a URL, git, `github:`/`gitlab:`/`bitbucket:` or `user/repo` | Diff-aware, needs a base |
| Files that scripts run with node are scanned with the strict `SCRIPTISH` rules, even when named `*.min.js` | Always |

Legitimate patterns that must stay clean (covered by fixtures): `node dist/main`, `node --require ./polyfill.js node_modules/…`, husky `prepare` via `node -e "…execSync('npx husky')…"`, `node --test`, Expo CLI.

## Diff-aware checks (D07)
Need a base revision: the push's `BEFORE`, or for staged scans `HEAD`. Skipped in sweep mode, which has no base.
- An existing source file (`.js/.ts/.jsx/.tsx`, outside `public/`, `static/`, `assets/`, `vendor/`, generated and fixture folders, `*.d.ts`, `*.min.*`) gains a line longer than 3000 characters.
- `.gitignore` newly ignores itself, re-includes `.env` (`!.env`), or hides `.github`, `.githooks` or `.husky`.
- A push deletes a guard file (`.github/guard/repo-guard.mjs`, `.github/workflows/repo-guard.yml`, `.githooks/pre-commit`).

## Known false-positive sources (fixed)
CKEditor builds containing bidi characters (now `skipIn`); a project that deliberately ignores `.bat` files (rule narrowed); WebP/JPEG images named `.png` (`FAMILIES`); older scanners carrying signatures (`SIGNATURE_DOC`); years-old `.gitignore` self-ignore residue on every branch of one repository (made diff-aware — without it a sweep would have rewritten legitimate branches).
