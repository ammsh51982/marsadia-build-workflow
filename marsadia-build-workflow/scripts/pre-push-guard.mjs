#!/usr/bin/env node
/**
 * Marsadia Build Workflow — the pre-push guard (rule R3 of "Saving GitHub Actions minutes
 * without losing accuracy").
 *
 * It refuses a push whose generated records are out of date, so a run is never spent only to
 * learn that a count was stale. The same check runs in three places: the git pre-push hook,
 * /wrap, and the CI's `records` job.
 *
 * What it checks:
 *   1. The state file's task count. When "## Current slice" in docs/STATE.md says "N of M tasks"
 *      and names the slice's spec folder (specs/<slice>/...), N and M must equal the ticked and
 *      the total tasks of specs/<slice>/tasks.md.
 *   2. The project's own record checks: when package.json has a script `check:records` (for
 *      example a check that generated inventories are current), it must pass.
 *
 *   node scripts/pre-push-guard.mjs              check the working folder (/wrap, the CI)
 *   node scripts/pre-push-guard.mjs --hook       check what is being pushed (the git hook)
 *   node scripts/pre-push-guard.mjs --install    install the git hook in this clone
 *
 * Install it for every clone from the "prepare" script of package.json, which npm runs on
 * every install:   "prepare": "node scripts/pre-push-guard.mjs --install"
 * A project without package.json runs --install in each session's setup instead.
 * --install never fails an install: it changes nothing in the CI, outside a git clone, or where
 * another pre-push hook or a hooks folder (core.hooksPath) is already in use — then it prints
 * the one line to add to that hook.
 *
 * Exit code: 0 the records are current (or nothing to check); 1 they are out of date, or the
 * project's own check failed; 2 a usage error. Never push with --no-verify: bring the records up to date and
 * commit them instead.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SIGN = 'marsadia-build-workflow pre-push guard';
const HOOK = `#!/bin/sh
# ${SIGN} (R3). Never push with --no-verify: bring the records up to date and commit them.
exec node scripts/pre-push-guard.mjs --hook "$@"
`;
const mode = process.argv[2] ?? '';

function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// --install
// ---------------------------------------------------------------------------
if (mode === '--install') {
  if (process.env.CI) {
    console.log('pre-push guard: not installed in the CI (nothing is pushed from there).');
    process.exit(0);
  }
  const hooksPath = git(['config', '--get', 'core.hooksPath'])?.trim();
  if (hooksPath) {
    console.log(
      `pre-push guard: this clone keeps its hooks in ${hooksPath}. Add this line to its pre-push hook:\n` +
        '  node scripts/pre-push-guard.mjs --hook "$@" || exit 1',
    );
    process.exit(0);
  }
  const hooksDir = git(['rev-parse', '--git-path', 'hooks'])?.trim();
  if (!hooksDir) {
    console.log('pre-push guard: not a git clone; nothing installed.');
    process.exit(0);
  }
  const file = path.resolve(ROOT, hooksDir, 'pre-push');
  if (existsSync(file) && !readFileSync(file, 'utf8').includes(SIGN)) {
    console.log(
      `pre-push guard: a pre-push hook is already there (${file}). Add this line to it:\n` +
        '  node scripts/pre-push-guard.mjs --hook "$@" || exit 1',
    );
    process.exit(0);
  }
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, HOOK);
  chmodSync(file, 0o755);
  console.log(`pre-push guard: installed (${path.relative(ROOT, file) || file}).`);
  process.exit(0);
}

if (mode && mode !== '--hook') {
  console.error('usage: node scripts/pre-push-guard.mjs [--hook | --install]');
  process.exit(2);
}

// ---------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------

// What is checked: the working folder, or (in the hook) each commit being pushed.
let sources = [{ label: 'the working folder', read: (file) => (existsSync(path.join(ROOT, file)) ? readFileSync(path.join(ROOT, file), 'utf8') : null) }];
if (mode === '--hook') {
  let input = '';
  try {
    input = readFileSync(0, 'utf8');
  } catch {
    input = '';
  }
  const shas = [
    ...new Set(
      input
        .split('\n')
        .map((line) => line.trim().split(/\s+/)[1])
        .filter((sha) => sha && !/^0+$/.test(sha)),
    ),
  ];
  if (shas.length > 0) {
    sources = shas.map((sha) => ({ label: `commit ${sha.slice(0, 7)}`, read: (file) => git(['show', `${sha}:${file}`]) }));
  } else if (input.trim()) {
    process.exit(0); // only branch deletions: nothing to check
  }
}

const problems = [];
const notes = [];

function taskCount(source) {
  const state = source.read('docs/STATE.md');
  if (state === null) {
    notes.push(`${source.label}: no docs/STATE.md; no task count to check`);
    return;
  }
  const section = state.match(/^## Current slice[ \t]*\n([\s\S]*?)(?=\n## |(?![\s\S]))/m)?.[1] ?? '';
  const count = section.match(/(\d+)\s+of\s+(\d+)\s+tasks\b/i);
  const folder = section.match(/\bspecs\/([^\s/`'"()<>\]]+)\//)?.[1];
  if (!count || !folder) {
    notes.push(`${source.label}: "Current slice" gives no "N of M tasks" with a spec folder; no task count to check`);
    return;
  }
  const file = `specs/${folder}/tasks.md`;
  const tasks = source.read(file);
  if (tasks === null) {
    if (Number(count[1]) === 0 && Number(count[2]) === 0) notes.push(`${source.label}: no tasks yet (0 of 0)`);
    else problems.push(`${source.label}: docs/STATE.md says "${count[0]}" of ${file}, which does not exist`);
    return;
  }
  const done = (tasks.match(/^\s*[-*]\s+\[[xX]\]/gm) ?? []).length;
  const total = done + (tasks.match(/^\s*[-*]\s+\[ \]/gm) ?? []).length;
  const [said, saidDone, saidTotal] = count;
  if (Number(saidDone) !== done || Number(saidTotal) !== total) {
    problems.push(
      `${source.label}: docs/STATE.md says "${said}", but ${file} has ${done} of ${total} tasks ticked — ` +
        'count them again (as /wrap does) and commit',
    );
  } else {
    notes.push(`${source.label}: task count current (${done} of ${total})`);
  }
}
sources.forEach(taskCount);

// The project's own record checks.
let pkg = null;
try {
  pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
} catch {
  pkg = null;
}
if (pkg?.scripts?.['check:records']) {
  if (mode === '--hook' && git(['status', '--porcelain', '--untracked-files=no'])?.trim()) {
    notes.push('the project\'s own record check runs on the working folder, which has changes not yet committed');
  }
  const run = spawnSync('npm', ['run', '--silent', 'check:records'], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (run.status !== 0) problems.push('the project\'s own record check (npm run check:records) failed — see above');
  else notes.push('the project\'s own record check passed');
} else {
  notes.push('no project record check (package.json script check:records)');
}

for (const note of notes) console.log(`pre-push guard: ${note}`);
if (problems.length > 0) {
  for (const problem of problems) console.error(`pre-push guard: OUT OF DATE — ${problem}`);
  console.error(
    mode === '--hook'
      ? 'pre-push guard: push refused. Bring the records up to date, commit, and push again. Never use --no-verify.'
      : 'pre-push guard: the records are out of date. Bring them up to date and commit before pushing.',
  );
  process.exit(1);
}
console.log('pre-push guard: records current.');
process.exit(0);
