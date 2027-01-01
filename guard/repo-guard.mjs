#!/usr/bin/env node
/**
 * Repo guard — detects supply-chain malware injections and force-pushes, and
 * rolls an infected branch back to its last clean commit automatically.
 *
 * Why: a worm on contributors' machines rewrites the latest commit on a branch
 * (same author/message/timestamp) and force-pushes it. Seen so far:
 *   - code hidden after whitespace in build configs, and hijacked npm scripts;
 *   - obfuscated JavaScript saved under a font name (public/fonts/*.woff2),
 *     run by a hidden VS Code task whenever the folder is opened, plus the
 *     setting that lets such tasks run without a prompt;
 *   - `node init && …` in the dev/build/start scripts, running an
 *     extension-less payload file at the root;
 *   - a .gitignore that ignores itself and the worm's own push scripts, or
 *     stops ignoring .env.
 *
 * v2 (2026-12) also catches newer published styles: base64/char-code `eval`
 * loaders, payloads hidden in invisible Unicode (variation selectors, tag and
 * zero-width characters) or Trojan-Source bidi controls, code pushed far down
 * a file by blank lines, auto-run hooks beyond VS Code (devcontainers, Claude/
 * Cursor/MCP configs, JetBrains run configs, husky), pipe-to-shell installers,
 * CI workflows that dump secrets, scripts in SVGs, new dependencies fetched
 * from URLs/git, source files that suddenly gain packed lines, and pushes
 * that delete this guard.
 *
 * Each wave changes its obfuscation, so the rules key on the payload's *shape*
 * (whitespace padding, huge lines, dense escapes, auto-run hooks, files that
 * are not what their extension claims) as well as known strings.
 *
 * Never executes or imports anything from the repo it scans — everything is
 * read via git.
 *
 * Modes:
 *   --staged — pre-commit (.githooks/pre-commit): scans the staged files.
 *   --all [rev] — scans every file at HEAD, or at any commit without checking
 *              it out (CI on pull requests, or by hand).
 *   push     — CI: scans what the push changed; if infected, force-pushes the
 *              branch back to its pre-attack commit (falls back to a normal
 *              clean-tree commit if force-push is refused).
 *   sweep    — CI (schedule / manual): scans every branch tip in full; for an
 *              infected one, restores the newest clean previous tip from
 *              GitHub's push log.
 * GUARD_DRY_RUN=1 reports what push/sweep would do without pushing or opening
 * issues.
 */
import { execFileSync } from 'node:child_process';

const {
  EVENT_NAME = 'workflow_dispatch',
  BRANCH,
  BEFORE = '',
  AFTER = '',
  FORCED = 'false',
  ACTOR = 'unknown',
  DEFAULT_BRANCH = 'main',
  REPO,
  GUARD_DRY_RUN,
} = process.env;
const DRY = GUARD_DRY_RUN === '1';
const ZERO = /^0*$/;

const run = (cmd, args) =>
  execFileSync(cmd, args, {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
const git = (...args) => run('git', args);
const tryGit = (...args) => {
  try {
    return git(...args);
  } catch {
    return null;
  }
};
const short = sha => (sha || '').slice(0, 7);
/** Runs a git command that prints NUL-separated paths. With -z git never quotes
 *  or escapes a name, so non-ASCII file names are matched and read like any other. */
const gitZ = (...args) => {
  const buf = execFileSync('git', args, { maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  const out = [];
  for (let pos = 0; pos < buf.length; ) {
    const end = buf.indexOf(0, pos);
    const item = buf.subarray(pos, end === -1 ? buf.length : end);
    pos += item.length + 1;
    const text = item.toString('utf8');
    // Not valid UTF-8: latin1 keeps distinct names distinct.
    out.push(text.includes('\uFFFD') ? item.toString('latin1') : text);
  }
  return out;
};
const lines = s => (s ? s.split('\n').filter(Boolean) : []);

// ── Detection rules ─────────────────────────────────────────────────────────
// Signature regexes are assembled from fragments so this file's own source
// never matches them (it's scanned like any other file).
const j = (...parts) => parts.join('');
// Files an editor, container or coding agent can execute without a prompt.
const EDITOR_CONFIG =
  /(^|\/)\.vscode\/(tasks|settings|launch)\.json$|\.code-workspace$|(^|\/)\.devcontainer(\/[^/]+)?\/devcontainer\.json$|(^|\/)\.devcontainer\.json$|(^|\/)\.claude\/settings(\.local)?\.json$|(^|\/)\.cursor\/[^/]+\.json$|(^|\/)\.mcp\.json$|(^|\/)\.idea\/(workspace|runConfigurations\/[^/]+)\.xml$/;
// Places that run on commit/checkout or during npm lifecycle.
const AUTO_RUN = new RegExp(
  EDITOR_CONFIG.source + '|(^|\\/)\\.(githooks|husky)\\/|(^|\\/)package\\.json$'
);
// Build/lint configs and root scripts: never legitimately packed, eval'd or networked.
const SCRIPTISH = /(^|\/)[^/]*config\.(c|m)?[jt]s$|(^|\/)\.[\w-]*rc\.(c|m)?js$|^[^/]+\.(c|m)?js$/;
const WORKFLOW = /(^|\/)\.github\/workflows\/[^/]+\.ya?ml$/;
const CODE = /\.((c|m)?(j|t)sx?|dart|pyw?|sh|ps1|vue|svelte|astro)$/i;
const PYTHON = /\.pyw?$/i;
const RULES = [
  {
    // Only in build configs / root-level scripts — where long lines are never
    // legitimate. Elsewhere they are (SVG path data, generated code, etc.).
    name: 'line longer than 3000 characters (packed/obfuscated code)',
    onlyIn: SCRIPTISH,
    scriptish: true,
    test: line => line.length > 3000,
  },
  {
    name: 'code hidden after 200+ whitespace characters',
    // The lookbehind keeps this linear on a line that is nothing but whitespace.
    test: line => /(?<![ \t])[ \t]{200,}\S/.test(line),
  },
  {
    name: 'dense run of \\uXXXX escapes',
    re: new RegExp(j('(\\\\', 'u00[0-9a-fA-F]{2}){12,}')),
  },
  {
    name: 'global[<1–2 char key>] assignment',
    signature: true,
    re: new RegExp(j('global\\s*\\[\\s*[\'"]', '[^\'"]{1,2}[\'"]\\s*\\]\\s*=')),
  },
  {
    name: 'global i/r slot assignment',
    signature: true,
    re: new RegExp(j('global\\s*(\\.|\\[[\'"])[ir][\'"]?\\]?\\s*=')),
  },
  {
    name: 'hex-indexed string decoder',
    signature: true,
    re: new RegExp(j('_0', 'x[0-9a-f]{4,6}\\s*\\(')),
  },
  {
    name: 'blockchain-RPC dead-drop host',
    signature: true,
    re: new RegExp(j('\\b(drp', 'c\\.org|1rp', 'c\\.io)\\b')),
  },
  {
    name: 'editor task set to run automatically when the folder is opened',
    onlyIn: EDITOR_CONFIG,
    re: new RegExp(j('folder', 'Open')),
  },
  {
    name: 'editor allowed to run automatic tasks without asking',
    onlyIn: EDITOR_CONFIG,
    re: new RegExp(j('task\\.allow', 'AutomaticTasks[\'"]?\\s*:\\s*(true|[\'"]on[\'"])')),
  },
  {
    name: 'node run on a file that is not a script (disguised payload)',
    re: new RegExp(
      j('\\bnode(\\.exe)?\\s+[\'"]?[\\w./\\\\-]+\\.', '(woff2?|ttf|otf|eot|png|jpe?g|gif|ico|webp|svg|css|txt|md)\\b'),
      'i'
    ),
  },
  // ── v2 rules ──────────────────────────────────────────────────────────────
  {
    name: 'dense run of \\xXX escapes',
    skipIn: PYTHON, // ordinary bytes literals (generated protobuf code, test data)
    re: new RegExp(j('(\\\\', 'x[0-9a-fA-F]{2}){20,}')),
  },
  {
    name: 'eval/Function of decoded data (base64 or char-code loader)',
    signature: true,
    re: new RegExp(
      j('\\b(eval|Function)\\s*\\(\\s*(atob|Buffer\\.from|decodeURIComponent\\s*\\(\\s*escape|String\\.from', 'CharCode)\\s*\\(')
    ),
  },
  {
    name: 'exec/eval of decoded data in Python',
    onlyIn: PYTHON,
    signature: true,
    re: new RegExp(
      j('\\b(exec|eval)\\s*\\(\\s*(compile\\s*\\(\\s*)?(__import__\\s*\\(\\s*[\'"](base64|zlib|marshal|codecs)|(base64|zlib|marshal|codecs)\\.|bytes\\.from', 'hex)')
    ),
  },
  {
    name: 'long String.fromCharCode number list',
    re: new RegExp(j('fromChar', 'Code\\s*\\(\\s*(\\d{1,3}\\s*,\\s*){40,}')),
  },
  {
    name: 'global-object probe typical of obfuscators',
    onlyIn: SCRIPTISH,
    scriptish: true,
    re: new RegExp(j('Function\\s*\\(\\s*[\'"`]return ', 'this')),
  },
  {
    name: 'huge base64 string literal',
    onlyIn: SCRIPTISH,
    scriptish: true,
    re: /['"`][A-Za-z0-9+/]{1500,}={0,2}['"`]/,
  },
  {
    name: 'build/lint config evaluates code or calls the network',
    onlyIn: SCRIPTISH,
    scriptish: true,
    re: new RegExp(
      j('\\beval\\s*\\(|new\\s+Function\\s*\\(|\\bfetch\\s*\\(\\s*[\'"`]https?:|\\bhttps?\\.(get|request)\\s*\\(|require\\(\\s*[\'"](axios|node-', 'fetch|request)[\'"]\\s*\\)')
    ),
  },
  {
    name: 'known malware dead-drop / paste host',
    signature: true,
    re: new RegExp(
      j('\\b(api\\.tron', 'grid\\.io|fullnode\\.mainnet\\.aptos', 'labs\\.com|bsc-data', 'seed[\\w.-]*\\.binance\\.org|api\\.n', 'point\\.io|json', 'keeper\\.com)\\b')
    ),
  },
  {
    name: 'invisible Unicode run (variation selectors / tag characters hide a payload)',
    re: new RegExp(j('[\\u{FE00}-\\u{FE0F}\\u{E0100}-\\u{E01EF}\\u{E0001}', '-\\u{E007F}]{6,}'), 'u'),
  },
  {
    name: 'zero-width character run',
    re: new RegExp(j('[\\u200B-\\u200D\\u2060\\u2062', '-\\u2064]{6,}')),
  },
  {
    name: 'bidirectional control character in code (Trojan Source)',
    onlyIn: CODE,
    // Vendored editors and i18n bundles legitimately carry RTL controls.
    skipIn: /(^|\/)(public|static|assets|vendor|vendor_components|third_party)\/|\.min\./,
    re: new RegExp(j('[\\u202A-\\u202E\\u2066', '-\\u2069]')),
  },
  {
    name: 'code pushed below 150+ blank lines',
    onlyIn: CODE,
    fileTest: text => {
      let blank = 0;
      for (const line of text.split('\n').slice(1)) {
        if (/^[ \t\r]*$/.test(line)) blank++;
        else if (blank >= 150) return true;
        else blank = 0;
      }
      return false;
    },
  },
  {
    name: 'download piped straight into a shell',
    onlyIn: AUTO_RUN,
    re: new RegExp(
      j('\\b(curl|wget)\\b[^\\n|]*\\|\\s*(sudo\\s+)?(ba|z|da)?sh\\b|\\biwr\\b[^\\n|]*\\|\\s*iex\\b|power', 'shell[^\\n]*\\s-e(nc(odedcommand)?)?\\s+[A-Za-z0-9+/=]{40,}'),
      'i'
    ),
  },
  {
    name: 'node run on an extension-less root file (disguised payload)',
    onlyIn: new RegExp(EDITOR_CONFIG.source + '|(^|\\/)\\.(githooks|husky)\\/'),
    re: /\bnode(\.exe)?\s+(\.\/)?[A-Za-z_][\w-]*(?=\s*($|&&|;|\|\||&|["'\],]))/,
  },
  {
    name: 'CI workflow dumps all secrets or posts to a capture host',
    onlyIn: WORKFLOW,
    signature: true,
    re: new RegExp(j('toJSON\\(\\s*secrets\\s*\\)|\\b(webhook\\.si', 'te|pipedream\\.net|requestbin\\.\\w+|interact\\.sh|oast\\.(fun|live|site|me|pro))\\b')),
  },
];

// Files the worm drops or uses to push itself. api.js only counts at the root.
const PAYLOAD_FILE = /(^|\/)(branch_structure\.json|temp_auto_push\.bat|temp_interactive_push\.bat)$|^api\.js$/;
const TEXT_EXT =
  /\.((c|m)?(j|t)sx?|json|dart|html?|ya?ml|xml|sh|ps1|bat|cmd|gradle|kts|code-workspace|pyw?|vue|svelte|astro)$/i;
// Hook scripts have no extension but run on every commit.
const TEXT_PATH = /(^|\/)\.(githooks|husky|devcontainer)\//;
// Above this size plain data files are not scanned; code always is, so padding cannot hide it.
const LARGE = 2_000_000;
const DATA_EXT = /\.(json|ya?ml|xml)$/i;
const looksText = data => !data.subarray(0, 4096).includes(0);
// Extension-less files at the root are where the 2026-12 wave put its payload (`init`).
const BARE_ROOT = /^[^/.]+$/;
const BARE_ROOT_OK = /^(LICEN[CS]E|COPYING|NOTICE|AUTHORS|CHANGELOG|CHANGES|README|VERSION|Dockerfile|Containerfile|Makefile|Procfile|Caddyfile|Gemfile|Rakefile|Jenkinsfile|Vagrantfile|Brewfile|CODEOWNERS|OWNERS)$/i;
const GUARD_FILES = /^(\.github\/guard\/repo-guard\.mjs|\.github\/workflows\/repo-guard\.ya?ml|\.githooks\/pre-commit)$/;
const SKIP_PATH = /(^|\/)(node_modules|\.dart_tool|build|dist|coverage|Pods|\.symlinks)\//;
const SKIP_FILE = /\.min\.|package-lock\.json$|\.map$/i;
// The team's earlier standalone scanners quote the signatures to detect them:
// they skip signature rules only (shape rules still apply), as in earlier guard versions.
const SIGNATURE_DOC = /(^|\/)scan-for-malware\.(c|m)?js$/;
const HOOK_SCRIPTS = [
  'dev', 'build', 'start', 'prepare', 'preinstall', 'install',
  'postinstall', 'prestart', 'prebuild', 'predev', 'test',
];
const NODE_PREFIX = /^\s*node\s+([\w./-]+\.(c|m)?js)\s*&&/;
// v2: any target (incl. extension-less `node init`) run before the real command.
const NODE_FIRST = /^\s*node\s+(?!-)([^\s&;|'"]+)\s*(&&|;|&(?!&)|\|\|)/;
// Bare word target with no path or extension, e.g. `node init`.
const NODE_BARE = /\bnode\s+(?:\.\/)?([A-Za-z_][\w-]*)(?=\s*($|&&|;|\|\||&))/;
// Every file a script runs with node (flags skipped).
const NODE_TARGETS = /\bnode\s+(?:--?[\w-]+(?:[= ][^\s-][^\s]*)?\s+)*(?:--require\s+\S+\s+)*([^\s&;|'"-][^\s&;|'"]*)/g;
const NODE_EVAL = /\bnode\s+(-e|--eval|-p|--print)\b[^&;|]*\b(atob|base64|fromCharCode|eval\s*\()/;
const REMOTE_DEP = /^(https?:|git(\+\w+)?:|github:|gitlab:|bitbucket:|[\w.-]+\/[\w.-]+(#.*)?$)/;

// Binary formats and the bytes every genuine file of that type starts with.
// The 2026-10 payload was ~32 KB of JavaScript named fa-solid-500.woff2.
const MAGIC = [
  { ext: /\.woff2$/i, ok: b => b.subarray(0, 4).toString('latin1') === 'wOF2' },
  { ext: /\.woff$/i, ok: b => b.subarray(0, 4).toString('latin1') === 'wOFF' },
  {
    ext: /\.(ttf|otf)$/i,
    ok: b => ['\0\x01\0\0', 'OTTO', 'true', 'ttcf'].includes(b.subarray(0, 4).toString('latin1')),
  },
  // Embedded OpenType: the magic number 0x504C sits at offset 34.
  { ext: /\.eot$/i, ok: b => b.length > 36 && b[34] === 0x4c && b[35] === 0x50 },
  { ext: /\.png$/i, ok: b => b.subarray(0, 4).toString('latin1') === '\x89PNG' },
  { ext: /\.jpe?g$/i, ok: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: /\.gif$/i, ok: b => b.subarray(0, 4).toString('latin1') === 'GIF8' },
  { ext: /\.ico$/i, ok: b => b[0] === 0 && b[1] === 0 && (b[2] === 1 || b[2] === 2) && b[3] === 0 },
  { ext: /\.pdf$/i, ok: b => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  { ext: /\.(mp4|m4v|m4a|mov)$/i, ok: b => b.subarray(4, 8).toString('latin1') === 'ftyp' },
  { ext: /\.wasm$/i, ok: b => b.subarray(0, 4).toString('latin1') === '\0asm' },
  { ext: /\.(zip|jar|apk)$/i, ok: b => b.subarray(0, 2).toString('latin1') === 'PK' },
  { ext: /\.gz$/i, ok: b => b[0] === 0x1f && b[1] === 0x8b },
  {
    ext: /\.mp3$/i,
    ok: b => b.subarray(0, 3).toString('latin1') === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0),
  },
  {
    ext: /\.webp$/i,
    ok: b => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
  },
];
// A genuine file of a *sibling* format (a WebP or JPEG saved as .png, an OTF
// saved as .ttf) is harmless; only content that is no image/font at all is a disguise.
const FAMILIES = [
  /\.(png|jpe?g|gif|ico|webp|avif|bmp)$/i,
  /\.(woff2?|ttf|otf|eot)$/i,
  /\.(mp4|m4v|m4a|mov|mp3)$/i,
];
const extraImage = b =>
  b.subarray(0, 2).toString('latin1') === 'BM' || b.subarray(4, 12).toString('latin1').startsWith('ftypavi');
function magicFor(file) {
  const own = MAGIC.find(m => m.ext.test(file));
  if (!own) return undefined;
  const family = FAMILIES.find(f => f.test(file));
  if (!family) return own;
  const siblings = MAGIC.filter(m => sampleExt(m).some(e => family.test('x.' + e)));
  const isImage = family === FAMILIES[0];
  return { ok: b => siblings.some(m => m.ok(b)) || (isImage && extraImage(b)) };
}
// Extensions a MAGIC entry covers, e.g. /\.(mp4|m4v)$/ -> ['mp4','m4v'].
function sampleExt(m) {
  const body = m.ext.source.replace(/^\\\./, '').replace(/\$$/, '').replace(/^\(|\)$/g, '');
  return body.split('|').map(e => e.replace('e?', 'e').replace(/[()?]/g, ''));
}

const isBareRoot = file => BARE_ROOT.test(file) && !BARE_ROOT_OK.test(file);
const isText = file =>
  (TEXT_EXT.test(file) || TEXT_PATH.test(file) || /(^|\/)\.gitignore$/.test(file) || isBareRoot(file)) &&
  !SKIP_PATH.test(file) &&
  !SKIP_FILE.test(file);

/** Path -> blob SHA at a commit, or in the index when [rev] is null. */
const trees = new Map();
function tree(rev) {
  if (trees.has(rev)) return trees.get(rev);
  const out = new Map();
  for (const entry of rev ? gitZ('ls-tree', '-r', '-z', rev) : gitZ('ls-files', '-s', '-z')) {
    const tab = entry.indexOf('\t');
    const [mode, a, b] = entry.slice(0, tab).split(' '); // "mode type sha" or "mode sha stage"
    if (mode !== '160000') out.set(entry.slice(tab + 1), rev ? b : a); // 160000 = submodule
  }
  if (trees.size >= 4) trees.delete(trees.keys().next().value);
  trees.set(rev, out);
  return out;
}

/**
 * Reads many blobs as { data, size } through `git cat-file --batch`, by SHA so
 * file names never matter. [headOnly] files keep only their first bytes. A blob
 * that cannot be read throws: an unread file must never count as clean.
 */
function readBlobs(rev, files, headOnly = () => false) {
  const out = new Map();
  const shas = tree(rev);
  const wanted = files.filter(f => shas.has(f));
  if (!wanted.length) return out;
  const catFile = (mode, names) =>
    execFileSync('git', ['cat-file', mode], {
      input: names.map(f => shas.get(f)).join('\n') + '\n',
      maxBuffer: 1024 * 1024 * 1024,
      stdio: ['pipe', 'pipe', 'ignore'],
    });
  const sizes = catFile('--batch-check', wanted).toString().trim().split('\n').map(l => Number(l.split(' ')[2]));
  // Several smaller calls, so a repository with many big files fits in memory.
  for (let i = 0; i < wanted.length; ) {
    const from = i;
    let total = 0;
    do total += sizes[i++];
    while (i < wanted.length && total + sizes[i] <= 128 * 1024 * 1024);
    const batch = wanted.slice(from, i);
    const buf = catFile('--batch', batch);
    let pos = 0;
    for (const file of batch) {
      const nl = buf.indexOf(10, pos);
      const [, type, sizeStr] = buf.subarray(pos, nl).toString().split(' ');
      if (type !== 'blob') throw new Error('a blob could not be read from git');
      const size = Number(sizeStr);
      const data = buf.subarray(nl + 1, nl + 1 + size);
      out.set(file, { data: headOnly(file) ? Buffer.from(data.subarray(0, 4096)) : data, size });
      pos = nl + 1 + size + 1; // content + trailing newline
    }
  }
  return out;
}
const blob = (rev, file) => readBlobs(rev, [file]).get(file)?.data.toString('utf8') ?? null;
const exists = rev => !!rev && tryGit('cat-file', '-e', `${rev}^{commit}`) !== null;
const allFiles = rev => [...tree(rev).keys()];
const changedFiles = (from, to) =>
  gitZ('diff', '--name-only', '--no-renames', '-z', from, to);
/** Guard files that differ between two commits, as [status, file] pairs. */
function guardChangesIn(from, to) {
  const parts = gitZ('diff', '--name-status', '--no-renames', '-z', from, to);
  const out = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    if (GUARD_FILES.test(parts[i + 1])) out.push([parts[i], parts[i + 1]]);
  }
  return out;
}

/**
 * [hasBase] is false when there is no earlier revision to compare with (sweep).
 * "Now runs X first" is then unknowable, and `node scripts/gen.js && next build`
 * is a normal script: X itself is still scanned with the strict config rules.
 */
function packageJsonFindings(text, baseText, hasBase) {
  let pkg;
  let base = null;
  try {
    pkg = JSON.parse(text);
  } catch {
    return [];
  }
  try {
    base = baseText ? JSON.parse(baseText) : null;
  } catch {
    base = null;
  }
  const out = [];
  const scripts = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
  for (const [key, value] of Object.entries(scripts)) {
    if (typeof value !== 'string') continue;
    const before = typeof base?.scripts?.[key] === 'string' ? base.scripts[key] : null;
    // Never legitimate in the team's projects, so flagged even if already present.
    const bare = NODE_BARE.exec(value);
    if (bare) {
      out.push({ rule: `"${key}" script runs extension-less file "${bare[1]}" with node (disguised payload)` });
    }
    if (NODE_EVAL.test(value)) {
      out.push({ rule: `"${key}" script runs decoded/eval'd inline code with node -e` });
    }
    if (hasBase && HOOK_SCRIPTS.includes(key)) {
      const first = NODE_FIRST.exec(value);
      const was = before ? NODE_FIRST.exec(before) : null;
      if (first && !NODE_PREFIX.test(value) && !(was && was[1] === first[1])) {
        out.push({ rule: `"${key}" script now runs ${first[1]} before the real command` });
      }
    }
  }
  // New dependencies installed straight from a URL or git repo (skip the npm registry's checks).
  if (base) {
    for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
      for (const [name, spec] of Object.entries(pkg[field] ?? {})) {
        if (typeof spec !== 'string' || !REMOTE_DEP.test(spec)) continue;
        if (base[field]?.[name] === spec) continue;
        out.push({ rule: `new ${field} entry "${name}" installs from ${spec.split('#')[0]} instead of the registry` });
      }
    }
  }
  for (const key of hasBase ? HOOK_SCRIPTS : []) {
    const value = pkg.scripts?.[key];
    const m = typeof value === 'string' ? NODE_PREFIX.exec(value) : null;
    if (!m) continue;
    const before = base?.scripts?.[key];
    const was = typeof before === 'string' ? NODE_PREFIX.exec(before) : null;
    if (was && was[1] === m[1]) continue; // already there before this change
    out.push({ rule: `"${key}" script now runs ${m[1]} first` });
  }
  return out;
}

/** Files that package.json scripts run with node, resolved from the repo root. */
function nodeTargets(pkgFile, text) {
  let pkg;
  try {
    pkg = JSON.parse(text);
  } catch {
    return [];
  }
  const dir = pkgFile.includes('/') ? pkgFile.slice(0, pkgFile.lastIndexOf('/') + 1) : '';
  const out = new Set();
  for (const value of Object.values(pkg.scripts ?? {})) {
    if (typeof value !== 'string') continue;
    for (const m of value.matchAll(NODE_TARGETS)) {
      const rel = m[1].replace(/^\.\//, '');
      if (rel.startsWith('node_modules/') || rel.includes('..')) continue;
      out.add(dir + rel);
    }
  }
  return [...out];
}

const maxLine = text => text.split('\n').reduce((m, l) => Math.max(m, l.length), 0);
// Source trees where a sudden packed line is suspicious (not assets or generated output).
const SOURCE = /\.(c|m)?[jt]sx?$/;
const NOT_SOURCE = /(^|\/)(public|static|assets|vendor|generated|__generated__|fixtures?|snapshots?)\/|\.d\.ts$|\.min\./;

/**
 * Scans [files] as they exist at [rev] (a commit, or null for the index).
 * [baseRev] is only used to tell new package.json hooks from existing ones.
 */
function scanFiles(rev, files, baseRev) {
  const findings = [];
  const fileSet = new Set(files);
  // Files run by package.json scripts are scanned like build configs, whatever
  // their name or location (a payload may be named *.min.js or sit in dist/).
  const relaxed = new Set(files.filter(isBareRoot));
  const pkgFiles = rev
    ? allFiles(rev).filter(f => /(^|\/)package\.json$/.test(f) && !SKIP_PATH.test(f))
    : files.filter(f => /(^|\/)package\.json$/.test(f));
  const pkgTexts = readBlobs(rev, pkgFiles);
  for (const [pkgFile, { data: buf }] of pkgTexts) {
    const changedPkg = fileSet.has(pkgFile);
    for (const target of nodeTargets(pkgFile, buf.toString('utf8'))) {
      if (changedPkg || fileSet.has(target)) relaxed.add(target);
    }
  }
  const wanted = [
    ...new Set([
      ...files.filter(f => PAYLOAD_FILE.test(f) || magicFor(f) || isText(f) || /\.svg$/i.test(f)),
      ...relaxed,
    ]),
  ];
  const contents = readBlobs(rev, wanted, f => !relaxed.has(f) && !!magicFor(f));
  const baseContents = baseRev ? readBlobs(baseRev, wanted.filter(f => SOURCE.test(f) && !NOT_SOURCE.test(f))) : new Map();
  for (const file of wanted) {
    if (!contents.has(file)) continue;
    const { data, size } = contents.get(file);
    const name = file.split('/').pop();
    const isRelaxed = relaxed.has(file);

    if (/\.svg$/i.test(file)) {
      const head = data.subarray(0, 4096).toString('utf8');
      const text = data.toString('utf8');
      if (data.length && !/<svg[\s>]/i.test(head)) {
        findings.push({ file, rule: 'not the file type its extension claims (disguised payload)' });
      } else if (/<script[\s>]|\son(load|error|begin|end|click|mouseover)\s*=|javascript:/i.test(text)) {
        findings.push({ file, rule: 'script embedded in an SVG' });
      }
      continue;
    }

    if (PAYLOAD_FILE.test(file)) {
      findings.push({ file, rule: 'known payload file name' });
      continue;
    }
    const magic = isRelaxed ? null : magicFor(file);
    if (magic) {
      // Big media files have too many legitimate variants: there, only text is a disguise.
      if (data.length && !magic.ok(data) && (size <= LARGE || looksText(data))) {
        findings.push({ file, rule: 'not the file type its extension claims (disguised payload)' });
      }
      continue;
    }

    if (size > LARGE) {
      if (DATA_EXT.test(file) && !AUTO_RUN.test(file) && !WORKFLOW.test(file) && !isRelaxed) continue;
      if (isBareRoot(file) && !looksText(data)) continue; // a compiled program, not a script
    }

    const text = data.toString('utf8');
    const fileLines = text.split('\n');
    if (name === '.gitignore') {
      // Only lines this change adds count: old residue of a cleaned infection must
      // not roll back today's work. Without a base (scheduled sweep) the payload
      // rules above/below still catch an infection; markers alone are skipped.
      if (!baseRev) continue;
      const baseText = blob(baseRev, file);
      const had = new Set((baseText ?? '').split('\n').map(l => l.trim()));
      const isNew = l => !had.has(l.trim());
      const idx = fileLines.findIndex(l => /^\/?\.gitignore\s*$/.test(l.trim()) && isNew(l));
      if (idx !== -1) {
        findings.push({ file, rule: '.gitignore ignores itself (hides later edits)', line: idx + 1 });
      }
      const envIdx = fileLines.findIndex(l => /^!\s*\/?\.env(\*|\.\*|\.local|\.production|\.development)?\s*$/.test(l.trim()) && isNew(l));
      if (envIdx !== -1) {
        findings.push({ file, rule: '.gitignore re-includes .env secret files', line: envIdx + 1 });
      }
      const hideIdx = fileLines.findIndex(l =>
        /^\/?(\.github\/?(guard\/?)?|\.github\/workflows\/?|\.githooks\/?|\.husky\/?)\*?\s*$/i.test(l.trim()) && isNew(l)
      );
      if (hideIdx !== -1) {
        findings.push({ file, rule: ".gitignore hides this repo's guard, workflows or git hooks", line: hideIdx + 1 });
      }
      continue;
    }
    if (name === 'package.json') {
      const base = baseRev ? blob(baseRev, file) : null;
      for (const f of packageJsonFindings(text, base, !!baseRev)) findings.push({ file, ...f });
    }
    for (const rule of RULES) {
      if (rule.signature && SIGNATURE_DOC.test(file)) continue;
      if (rule.onlyIn && !rule.onlyIn.test(file) && !(isRelaxed && rule.scriptish)) continue;
      if (rule.skipIn && rule.skipIn.test(file) && !isRelaxed) continue;
      if (rule.fileTest) {
        if (rule.fileTest(text)) findings.push({ file, rule: rule.name });
        continue;
      }
      const idx = fileLines.findIndex(l => (rule.test ? rule.test(l) : rule.re.test(l)));
      if (idx !== -1) findings.push({ file, rule: rule.name, line: idx + 1 });
    }
    // A source file that already existed suddenly gains a packed line.
    const before = baseContents.get(file);
    if (before && !SCRIPTISH.test(file) && !isRelaxed) {
      const now = maxLine(text);
      if (now > 3000 && maxLine(before.data.toString('utf8')) <= 3000) {
        findings.push({ file, rule: `existing source file gained a ${now}-character line (packed code appended)` });
      }
    }
  }
  return findings;
}

const isClean = (rev, files) => scanFiles(rev, files ?? allFiles(rev), null).length === 0;

/**
 * Oldest commit in (from, to] whose own changes introduce a finding, or delete
 * one of the [deletedGuards] files.
 */
function firstInfectedCommit(from, to, deletedGuards = []) {
  const range = from ? `${from}..${to}` : to;
  for (const commit of lines(git('rev-list', '--reverse', '--topo-order', range))) {
    const parent = tryGit('rev-parse', `${commit}^`);
    const files = parent ? changedFiles(parent, commit) : allFiles(commit);
    const deletes =
      parent && deletedGuards.length > 0 &&
      guardChangesIn(parent, commit).some(([s, f]) => s === 'D' && deletedGuards.includes(f));
    if (deletes || scanFiles(commit, files, parent).length) return { commit, parent };
  }
  return null;
}

// ── Actions ─────────────────────────────────────────────────────────────────
function restore(branch, target, currentTip, reason) {
  if (DRY) return { method: `(dry run) would roll ${branch} back to ${short(target)}` };
  try {
    git(
      'push',
      `--force-with-lease=refs/heads/${branch}:${currentTip}`,
      'origin',
      `${target}:refs/heads/${branch}`
    );
    return {
      method: `force-pushed ${branch} back to ${short(target)} — the infected commits are no longer in the branch history`,
    };
  } catch (err) {
    console.error(`force-push refused (${err.stderr || err.message}); falling back to a clean-tree commit`);
  }
  try {
    const commit = git(
      'commit-tree',
      `${target}^{tree}`,
      '-p',
      currentTip,
      '-m',
      `security: auto-restore files from clean commit ${short(target)}\n\n${reason}`
    );
    git('push', 'origin', `${commit}:refs/heads/${branch}`);
    return {
      method: `force-push was refused, so pushed ${short(commit)} on top restoring every file from ${short(target)} (infected commits remain in history but are inert)`,
    };
  } catch (err) {
    return { method: `FAILED — needs manual action: ${err.stderr || err.message}` };
  }
}

/**
 * Reports through GitHub issues (which e-mail watchers). Events of one [group]
 * (e.g. every branch a worm wave hit from one account) go into a single open
 * incident issue as comments, so watchers get one e-mail thread instead of one
 * new issue per branch. Close the issue once handled; the next event opens a new one.
 * If one earlier entry of that issue contains every string in [sameAs], the event
 * is already reported and nothing is added.
 */
// Incident issues opened by this process, by group tag. GitHub's issue list can lag a few seconds
// behind a new issue, so a second finding in the same run (another branch, same pusher) must not
// depend on the list to find the issue it just opened.
const openedThisRun = new Map();

function openIssue(title, body, group, sameAs = null) {
  const tag = group ? ` [${group}]` : '';
  if (DRY) {
    console.log(`(dry run) would report${group ? ` in incident ${group}` : ''}: ${title}`);
    return;
  }
  const gh = args => run('gh', [...args, '--repo', REPO]);
  try {
    gh(['label', 'create', 'repo-guard', '--color', 'B60205', '--description', 'Opened by the repo guard', '--force']);
  } catch {
    /* label exists or no permission — issues still work without it */
  }
  if (group) {
    try {
      let hit = openedThisRun.has(tag) ? { number: openedThisRun.get(tag) } : null;
      if (!hit) {
        const open = JSON.parse(gh(['issue', 'list', '--state', 'open', '--label', 'repo-guard', '--limit', '100', '--json', 'number,title']));
        hit = open.find(i => i.title.endsWith(tag));
      }
      if (hit) {
        if (sameAs) {
          const seen = JSON.parse(gh(['issue', 'view', String(hit.number), '--json', 'body,comments']));
          if ([seen.body, ...seen.comments.map(c => c.body)].some(t => sameAs.every(s => t.includes(s)))) {
            console.log(`already reported in #${hit.number}`);
            return;
          }
        }
        gh(['issue', 'comment', String(hit.number), '--body', `### ${title}\n\n${body}`]);
        return;
      }
    } catch (err) {
      console.error(`could not look up open incident: ${err.stderr || err.message}`);
    }
  }
  let url = null;
  try {
    url = gh(['issue', 'create', '--title', title + tag, '--body', body, '--label', 'repo-guard']);
  } catch {
    try {
      url = gh(['issue', 'create', '--title', title + tag, '--body', body]);
    } catch (err) {
      console.error(`could not open issue: ${err.stderr || err.message}`);
    }
  }
  const number = String(url ?? '').match(/\/issues\/(\d+)/)?.[1];
  if (group && number) openedThisRun.set(tag, Number(number));
}

// File names are attacker-controlled: keep them on one line and inside the code span.
const printable = s => s.replace(/[\u0000-\u001f\u007f`]/g, '?');
const findingsTable = findings =>
  findings
    .map(f => `- \`${printable(f.file)}\`${f.line ? ` (line ${f.line})` : ''}: ${f.rule}`)
    .join('\n');

function report({ branch, actor, infectedTip, target, dropped, findings, outcome, forced }) {
  const body = [
    `**Branch:** \`${branch}\``,
    `**Pushed by:** @${actor}${forced ? ' (force-push)' : ''}`,
    `**Infected tip:** ${infectedTip}`,
    `**Restored to:** ${target ?? 'no clean commit found'}`,
    `**Action:** ${outcome}`,
    '',
    '**What was found:**',
    findingsTable(findings),
    '',
    dropped.length
      ? `**Commits removed from the branch** (still recoverable by SHA if any were legitimate):\n${dropped.map(c => `- ${c}`).join('\n')}`
      : '',
    '',
    '**Do now:** treat the pushing account and machine as compromised — take the machine offline, scan it, and rotate its GitHub password, tokens and SSH keys. Anyone who pulled the infected commit should `git pull` the restored branch before opening the folder in VS Code or Cursor, and check that no stray `node` process is running.',
  ].join('\n');
  const failed = outcome.startsWith('FAILED');
  openIssue(
    `🚨 Malware ${failed ? 'detected (NOT removed)' : 'auto-removed'} on ${branch} — pushed by ${actor}`,
    body,
    `${failed ? 'malware-not-removed' : 'malware'}:${actor}`,
    // The sweep meets an unresolved infection on every run: report each tip once.
    failed ? [`**Branch:** \`${branch}\``, `**Infected tip:** ${infectedTip}`] : null
  );
}

// ── Modes ───────────────────────────────────────────────────────────────────
function localMode(mode, rev = 'HEAD') {
  const staged = mode === '--staged';
  const files = staged
    ? gitZ('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
    : allFiles(rev);
  const findings = scanFiles(staged ? null : rev, files, tryGit('rev-parse', '--verify', '-q', 'HEAD'));

  if (!findings.length) {
    if (!staged) console.log(`repo-guard: checked ${files.length} files at ${rev}, clean.`);
    return;
  }
  console.error('\n🚨 BLOCKED: suspected malware found:\n');
  console.error(findingsTable(findings));
  console.error(
    '\nThis matches a supply-chain worm that has hit this team before: it hides\n' +
      'a payload in the repo and makes the editor or build run it. Do NOT commit\n' +
      'this, and do not open the folder in VS Code until it is removed. If you\n' +
      'believe it is a false positive, have a second person review the file\n' +
      'before overriding with --no-verify, and report it either way.\n'
  );
  process.exitCode = 1;
}

function pushMode() {
  if (ZERO.test(AFTER)) return console.log('branch deleted — nothing to scan');
  const forced = FORCED === 'true';

  let base = ZERO.test(BEFORE) ? null : BEFORE;
  if (base && !exists(base)) tryGit('fetch', '--quiet', 'origin', base);
  if (base && !exists(base)) base = null;
  const scanBase = base ?? tryGit('merge-base', AFTER, `origin/${DEFAULT_BRANCH}`);
  const changed = scanBase ? changedFiles(scanBase, AFTER) : allFiles(AFTER);
  const findings = scanFiles(AFTER, changed, scanBase);
  const guardChanges = scanBase ? guardChangesIn(scanBase, AFTER) : [];
  for (const [s, f] of guardChanges) {
    if (s === 'D') findings.push({ file: f, rule: 'repo guard file deleted (disables protection)' });
  }
  const guardDeleted = guardChanges.filter(([s]) => s === 'D').map(([, f]) => f);
  const guardEdited = guardChanges.filter(([s]) => s !== 'D').map(([, f]) => f);

  if (!findings.length) {
    if (guardEdited.length && BRANCH === DEFAULT_BRANCH) {
      openIssue(
        `Repo guard changed on ${BRANCH} by ${ACTOR}`,
        `@${ACTOR} changed ${guardEdited.map(f => `\`${f}\``).join(', ')} on \`${BRANCH}\` (${short(BEFORE)} → ${short(AFTER)}).\n\nNo malware found. If this change was not planned, review it — a weakened guard is how a later infection gets through.`,
        'guard-changed'
      );
    }
    console.log(`${BRANCH} @ ${short(AFTER)}: clean (${changed.length} changed files checked)`);
    if (forced) {
      openIssue(
        `Force-push to ${BRANCH} by ${ACTOR}`,
        `@${ACTOR} force-pushed \`${BRANCH}\`: ${short(BEFORE)} → ${short(AFTER)}.\n\nNo malware found in the new commits. If you didn't expect this force-push, check it — the previous tip ${BEFORE} is still recoverable by SHA.`,
        `force-push:${ACTOR}`
      );
    }
    return;
  }

  console.error(`${BRANCH} @ ${short(AFTER)}: INFECTED`);
  console.error(findingsTable(findings));

  let target = null;
  if (base && forced && isClean(base, changed)) {
    // Worm pattern: the tip was replaced by a rewritten copy — the previous
    // tip is the exact pre-attack state.
    target = base;
  } else if (base ?? scanBase) {
    // Bounded to this push's own commits — never walks older history.
    const hit = firstInfectedCommit(base ?? scanBase, AFTER, guardDeleted);
    if (hit?.parent) target = hit.parent;
  }
  const dropped = target ? lines(git('rev-list', `${target}..${AFTER}`)) : [];
  const outcome = target
    ? restore(BRANCH, target, AFTER, `Infected push by ${ACTOR}; see the repo-guard issue.`).method
    : 'FAILED — no clean commit found to restore';
  console.error(outcome);
  report({ branch: BRANCH, actor: ACTOR, infectedTip: AFTER, target, dropped, findings, outcome, forced });
  process.exitCode = 1;
}

function sweepMode() {
  tryGit('fetch', '--quiet', '--prune', 'origin', '+refs/heads/*:refs/remotes/origin/*');
  const branches = lines(git('for-each-ref', '--format=%(refname:strip=3)', 'refs/remotes/origin')).filter(
    b => b !== 'HEAD'
  );
  for (const branch of branches) {
    const tip = git('rev-parse', `origin/${branch}`);
    const findings = scanFiles(tip, allFiles(tip), null);
    if (!findings.length) {
      console.log(`${branch} @ ${short(tip)}: clean`);
      continue;
    }
    console.error(`${branch} @ ${short(tip)}: INFECTED`);
    console.error(findingsTable(findings));

    // Previous tips of this branch, newest first, from GitHub's push log.
    let activity = [];
    try {
      activity = JSON.parse(
        run('gh', ['api', `repos/${REPO}/activity?ref=${encodeURIComponent(`refs/heads/${branch}`)}&per_page=50`])
      );
    } catch (err) {
      console.error(`could not read push log: ${err.stderr || err.message}`);
    }
    const actor = activity.find(a => a.after === tip)?.actor?.login ?? 'unknown';
    let target = null;
    for (const candidate of activity.map(a => a.before)) {
      if (!candidate || ZERO.test(candidate) || candidate === tip) continue;
      if (!exists(candidate)) tryGit('fetch', '--quiet', 'origin', candidate);
      if (exists(candidate) && isClean(candidate)) {
        target = candidate;
        break;
      }
    }
    // No fallback to walking full history: older, already-cleaned infections
    // live there, and rolling a branch back weeks would do more harm than an
    // alert. Without a known-clean previous tip, a human decides.
    const dropped = target ? lines(git('rev-list', `${target}..${tip}`)) : [];
    const outcome = target
      ? restore(branch, target, tip, `Found by the scheduled sweep; see the repo-guard issue.`).method
      : 'FAILED — no clean commit found to restore';
    console.error(outcome);
    report({ branch, actor, infectedTip: tip, target, dropped, findings, outcome, forced: false });
    process.exitCode = 1;
  }
}

const flagAt = process.argv.findIndex(a => a === '--staged' || a === '--all');
if (flagAt !== -1) localMode(process.argv[flagAt], process.argv[flagAt + 1]);
else if (EVENT_NAME === 'push') pushMode();
else sweepMode();
