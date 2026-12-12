#!/usr/bin/env node
/**
 * Marsadia Build Workflow — records only, or the full CI? (rule R4 of "Saving GitHub Actions
 * minutes without losing accuracy").
 *
 * The first step of the CI's `records` job. It decides whether the push that started the run
 * changed only records, and writes `full=true` or `full=false` to the job's outputs. The
 * `verify` and `isolation` jobs run unless the answer is exactly `full=false`, so an error, a
 * crash or a missing answer always runs the full CI (R0: if in doubt, run the check).
 *
 * The answer is `full=false` only when ALL of these hold:
 *   - the run was started by a push to a pull request (`synchronize`) or to a branch, not by
 *     opening a pull request, a hand start, a schedule or anything else;
 *   - the push only added commits on top of the previous head (no rewritten history);
 *   - no commit of the push carries `[full-ci]` in its message (the commit that closes a phase
 *     does, so the push that closes a phase always runs the full CI);
 *   - every file the push changed is a record (the list below);
 *   - the full CI's jobs (FULL_JOBS) passed on the previous head, or were skipped there by this
 *     same decision — so a red, cancelled or missing verdict is never carried forward. A skipped
 *     job counts only if its run finished and was not cancelled: a run cancelled by a newer push
 *     can mark its waiting jobs skipped, and those passed nothing.
 *
 * Records, by default: Markdown files that hold the state file, the findings (sweeps), the
 * decision records, the briefs, the backlog, the acceptance sheets and word lists, and the
 * spec-kit documents. Code, migrations, tests, workflows and dependency files are never
 * records. A file that anything in the full CI reads or builds is not a record either: take it
 * off the list (for example a documentation site built from docs/, or a test that reads a word
 * list). Add a project's own record paths with RECORDS_EXTRA.
 *
 *   node scripts/ci-scope.mjs                  in the CI (GitHub sets the environment below)
 *   node scripts/ci-scope.mjs --is-record <path>...   prints, for each path, record or not
 *
 * Environment: GITHUB_EVENT_NAME, GITHUB_EVENT_PATH, GITHUB_REPOSITORY, GITHUB_API_URL,
 * GITHUB_OUTPUT (all set by GitHub); GITHUB_TOKEN (pass `${{ github.token }}`; the job needs
 * `contents: read`, `checks: read` and `actions: read`); FULL_JOBS (default "verify,isolation");
 * RECORDS_EXTRA (more record patterns, comma-separated, same form as below).
 */
import { appendFileSync, readFileSync } from 'node:fs';

// Patterns: `**/` is any number of folders, `*` any characters within one name. Case is ignored.
const RECORDS = [
  'docs/STATE.md',
  'docs/BACKLOG.md',
  'docs/*-SWEEP.md',
  'docs/**/*acceptance*.md',
  'docs/**/*-words.md',
  'docs/**/words.md',
  'docs/**/*word-list*.md',
  'docs/**/*wordlist*.md',
  'docs/briefs/**/*.md',
  'docs/decisions/**/*.md',
  'specs/**/*.md',
  ...String(process.env.RECORDS_EXTRA ?? '')
    .split(',')
    .map((pattern) => pattern.trim())
    .filter(Boolean),
];

function toRegExp(pattern) {
  let source = '';
  for (let i = 0; i < pattern.length; i += 1) {
    const c = pattern[i];
    if (c === '*' && pattern[i + 1] === '*' && pattern[i + 2] === '/') {
      source += '(?:[^/]+/)*';
      i += 2;
    } else if (c === '*') {
      source += '[^/]*';
    } else {
      source += c.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${source}$`, 'i');
}
const MATCHERS = RECORDS.map(toRegExp);
const isRecord = (file) => typeof file === 'string' && MATCHERS.some((re) => re.test(file));

const args = process.argv.slice(2);
if (args[0] === '--is-record') {
  for (const file of args.slice(1)) console.log(`${isRecord(file) ? 'record' : 'not a record'}: ${file}`);
  process.exit(0);
}

const FULL_JOBS = String(process.env.FULL_JOBS ?? 'verify,isolation')
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean);

function answer(full, why) {
  console.log(`${full ? 'full CI' : 'records only'} — ${why}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `full=${full}\n`);
  process.exit(0);
}

async function api(path) {
  const base = process.env.GITHUB_API_URL || 'https://api.github.com';
  const response = await fetch(`${base}/${path}`, {
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      'x-github-api-version': '2022-11-28',
    },
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}`);
  return response.json();
}

try {
  const event = process.env.GITHUB_EVENT_NAME ?? '';
  const repo = process.env.GITHUB_REPOSITORY ?? '';
  if (!process.env.GITHUB_TOKEN || !repo) answer(true, 'no token or repository to read the push with');
  const payload = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? '', 'utf8'));

  let before;
  let after;
  if (event === 'pull_request') {
    if (payload.action !== 'synchronize') {
      answer(true, `the pull request was ${payload.action ?? 'started'}, not pushed to`);
    }
    before = payload.before;
    after = payload.after ?? payload.pull_request?.head?.sha;
  } else if (event === 'push') {
    before = payload.before;
    after = payload.after;
  } else {
    answer(true, `started by ${event || 'an unknown event'}, not by a push`);
  }
  if (!before || !after || /^0+$/.test(before)) answer(true, 'no previous head to compare with');

  const compare = await api(`repos/${repo}/compare/${before}...${after}`);
  if (compare.status !== 'ahead') {
    answer(true, `the push does not simply add commits to the previous head (${compare.status})`);
  }
  const commits = compare.commits ?? [];
  const files = compare.files;
  if (!Array.isArray(files) || files.length === 0 || files.length >= 300) {
    answer(true, 'the changed files could not all be listed');
  }
  if (commits.length < (compare.total_commits ?? Infinity)) {
    answer(true, 'the commits could not all be read');
  }
  if (commits.some((c) => /\[full-ci\]/i.test(c.commit?.message ?? ''))) {
    answer(true, 'a commit asks for the full CI ([full-ci]: the push closes a phase)');
  }
  const others = files.filter((f) => !isRecord(f.filename) || (f.previous_filename && !isRecord(f.previous_filename)));
  if (others.length > 0) {
    const named = others.slice(0, 5).map((f) => f.filename).join(', ');
    answer(true, `it changes more than records: ${named}${others.length > 5 ? ` and ${others.length - 5} more` : ''}`);
  }

  // The code this push carries is the code of the previous head. Carry that verdict forward
  // only if it was a pass.
  const runs = [];
  for (let page = 1; page <= 10; page += 1) {
    const got = await api(`repos/${repo}/commits/${before}/check-runs?per_page=100&page=${page}`);
    runs.push(...(got.check_runs ?? []));
    if ((got.check_runs ?? []).length < 100) break;
  }
  const verdicts = FULL_JOBS.map((name) => {
    const latest = runs
      .filter((run) => run.name === name && (run.app?.slug ?? 'github-actions') === 'github-actions')
      .sort((a, b) => Date.parse(b.started_at ?? 0) - Date.parse(a.started_at ?? 0))[0];
    return { name, conclusion: latest ? latest.conclusion ?? latest.status : 'missing', latest };
  });
  // A skipped job passed nothing unless this decision skipped it: its run must have finished
  // without being cancelled (in such a run the jobs are skipped only by a records-only answer).
  const runOf = new Map();
  for (const v of verdicts.filter((x) => x.conclusion === 'skipped')) {
    const id = String(v.latest.details_url ?? '').match(/\/actions\/runs\/(\d+)/)?.[1];
    if (!id) {
      v.conclusion = 'skipped (run unknown)';
      continue;
    }
    if (!runOf.has(id)) runOf.set(id, await api(`repos/${repo}/actions/runs/${id}`));
    const r = runOf.get(id);
    if (r.status !== 'completed' || r.conclusion === 'cancelled') {
      v.conclusion = `skipped in a run ${r.status !== 'completed' ? 'still going' : 'that was cancelled'}`;
    }
  }
  const notPassed = verdicts.filter((v) => !['success', 'skipped'].includes(v.conclusion));
  if (notPassed.length > 0) {
    answer(
      true,
      `the full CI did not pass on the previous head (${notPassed.map((v) => `${v.name}: ${v.conclusion}`).join(', ')})`,
    );
  }
  answer(false, `${files.length} record file(s) changed, and the full CI passed on the code it carries`);
} catch (error) {
  answer(true, `could not decide (${error.message}) — running everything`);
}
