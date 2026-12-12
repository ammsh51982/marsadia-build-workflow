#!/usr/bin/env node
/**
 * Marsadia Build Workflow — measure GitHub Actions minutes (rule R8 of "Saving GitHub Actions
 * minutes without losing accuracy"). Read only.
 *
 *   node scripts/ci-minutes.mjs <owner/repo> --since <time> [--branch <name>]
 *       A session's minutes, for /wrap: <time> is the session's first marker (an ISO time).
 *
 *   node scripts/ci-minutes.mjs <owner/repo> --month [YYYY-MM] [--allowance <minutes>]
 *       The month so far (this month unless one is named), against the plan's allowance.
 *
 *   Also: --until <time> ends the period early.
 *
 * It reads every workflow run the repository started in the period, and every job of each run
 * (re-runs included), and counts as GitHub counts: each job's time rounded up to a whole minute;
 * jobs on Windows count twice and on macOS ten times; self-hosted jobs are not counted. It prints
 * the minutes per workflow, the total, and separately the minutes of runs that failed ONLY on
 * out-of-date records: every failed step of the run is a record check (a step whose name says
 * "record", as the CI template's "Record checks" step does).
 *
 * Accuracy notes it prints where they apply: runs still going are counted so far; a public
 * repository's standard runners are free, so its minutes do not count against the plan; the
 * plan's allowance is shared by all the account's private repositories, and GitHub's billing
 * page is the final word.
 *
 * Needs the GitHub command tool `gh`, signed in. Exit code 0, or 1 on a usage or GitHub error.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const USAGE = `usage:
  node ci-minutes.mjs <owner/repo> --since <time> [--until <time>] [--branch <name>]
  node ci-minutes.mjs <owner/repo> --month [YYYY-MM] [--allowance <minutes>]`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

const [repo, ...rest] = process.argv.slice(2);
if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) fail(USAGE);
let since = null;
let until = null;
let branch = null;
let month = null;
let allowance = null;
for (let i = 0; i < rest.length; i += 1) {
  const word = rest[i];
  if (word === '--since') since = rest[(i += 1)];
  else if (word === '--until') until = rest[(i += 1)];
  else if (word === '--branch') branch = rest[(i += 1)];
  else if (word === '--allowance') allowance = Number(rest[(i += 1)]);
  else if (word === '--month') {
    month = /^\d{4}-\d{2}$/.test(rest[i + 1] ?? '') ? rest[(i += 1)] : new Date().toISOString().slice(0, 7);
  } else fail(`not understood: ${word}\n${USAGE}`);
}
if (!since && !month) fail(USAGE);
if (allowance !== null && !(allowance > 0)) fail('--allowance takes the plan\'s minutes, for example --allowance 3000');

const now = Date.now();
let from;
let to;
let monthEnd = null;
if (month) {
  const [y, m] = month.split('-').map(Number);
  from = Date.UTC(y, m - 1, 1);
  monthEnd = Date.UTC(y, m, 1);
  to = Math.min(now, monthEnd);
} else {
  from = Date.parse(since);
  to = until ? Date.parse(until) : now;
}
if (until) to = Math.min(to, Date.parse(until));
if (Number.isNaN(from) || Number.isNaN(to) || to <= from) fail('the period is not readable, or ends before it starts');

// ---------------------------------------------------------------------------
// GitHub, through `gh`.
// ---------------------------------------------------------------------------
async function get(path) {
  try {
    const { stdout } = await run('gh', ['api', path], { maxBuffer: 64 * 1024 * 1024 });
    return JSON.parse(stdout);
  } catch (error) {
    if (error.code === 'ENOENT') fail('The GitHub command tool (gh) is not installed.');
    return fail(`GitHub refused or failed: ${String(error.stderr || error.message).trim().split('\n').pop()}`);
  }
}

async function pool(items, size, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const index = next;
        next += 1;
        results[index] = await work(items[index]);
      }
    }),
  );
  return results;
}

const iso = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

// The runs list answers at most 1,000 runs for one query, so the period is read a day at a time.
const windows = [];
for (let start = from; start < to; start += 24 * 60 * 60 * 1000) {
  windows.push([start, Math.min(to, start + 24 * 60 * 60 * 1000) - 1000]);
}
let capped = false;
const runs = (
  await pool(windows, 4, async ([start, end]) => {
    const found = [];
    for (let page = 1; page <= 10; page += 1) {
      const query = `created=${iso(start)}..${iso(end)}&per_page=100&page=${page}${branch ? `&branch=${encodeURIComponent(branch)}` : ''}`;
      const got = (await get(`repos/${repo}/actions/runs?${query}`)).workflow_runs ?? [];
      found.push(...got);
      if (got.length < 100) break;
      if (page === 10) capped = true;
    }
    return found;
  })
).flat();

const minutesOf = (job) => {
  if (!job.started_at || job.conclusion === 'skipped' || (!job.runner_id && !job.runner_name)) {
    return { minutes: 0, selfHosted: false }; // never given a machine
  }
  const labels = (job.labels ?? []).map((label) => String(label).toLowerCase());
  if (labels.includes('self-hosted')) return { minutes: 0, selfHosted: true };
  const end = job.completed_at ? Date.parse(job.completed_at) : now;
  const ms = end - Date.parse(job.started_at);
  if (!(ms > 0)) return { minutes: 0, selfHosted: false };
  const rate = labels.some((l) => l.startsWith('macos')) ? 10 : labels.some((l) => l.startsWith('windows')) ? 2 : 1;
  return { minutes: Math.ceil(ms / 60000) * rate, selfHosted: false };
};

const RECORD_STEP = /\brecords?\b/i;
const perWorkflow = new Map();
let total = 0;
let lost = 0;
let lostRuns = 0;
let going = 0;
let selfHostedJobs = 0;

await pool(runs, 8, async (r) => {
  const jobs = [];
  for (let page = 1; page <= 10; page += 1) {
    const got = (await get(`repos/${repo}/actions/runs/${r.id}/jobs?filter=all&per_page=100&page=${page}`)).jobs ?? [];
    jobs.push(...got);
    if (got.length < 100) break;
  }
  let minutes = 0;
  for (const job of jobs) {
    const counted = minutesOf(job);
    minutes += counted.minutes;
    if (counted.selfHosted) selfHostedJobs += 1;
  }
  const name = r.name ?? 'unnamed workflow';
  const entry = perWorkflow.get(name) ?? { minutes: 0, runs: 0, failed: 0 };
  entry.minutes += minutes;
  entry.runs += 1;
  if (r.status !== 'completed') going += 1;
  if (r.conclusion === 'failure') {
    entry.failed += 1;
    const latest = jobs.filter((job) => (job.run_attempt ?? 1) === (r.run_attempt ?? 1));
    const failedJobs = latest.filter((job) => job.conclusion === 'failure');
    const failedSteps = failedJobs.flatMap((job) => (job.steps ?? []).filter((step) => step.conclusion === 'failure'));
    const onlyRecords =
      failedJobs.length > 0 &&
      failedJobs.every((job) => (job.steps ?? []).some((step) => step.conclusion === 'failure')) &&
      failedSteps.every((step) => RECORD_STEP.test(step.name ?? ''));
    if (onlyRecords) {
      lost += minutes;
      lostRuns += 1;
    }
  }
  perWorkflow.set(name, entry);
  total += minutes;
});

const n = (value) => Math.round(value).toLocaleString('en-US');
const info = await get(`repos/${repo}`);

console.log(
  `GitHub Actions minutes — ${repo} — ${iso(from).slice(0, 16).replace('T', ' ')} to ${iso(to)
    .slice(0, 16)
    .replace('T', ' ')} UTC${branch ? `, branch ${branch}` : ''}`,
);
for (const [name, entry] of [...perWorkflow].sort((a, b) => b[1].minutes - a[1].minutes)) {
  console.log(`  ${name}: ${n(entry.minutes)} min — ${entry.runs} run(s), ${entry.failed} failed`);
}
console.log(`total: ${n(total)} min`);
console.log(`lost to runs that failed only on out-of-date records: ${n(lost)} min — ${lostRuns} run(s)`);
if (going > 0) console.log(`still running: ${going} run(s), counted so far`);
if (selfHostedJobs > 0) console.log(`self-hosted jobs, not counted: ${selfHostedJobs}`);
if (capped) console.log('note: one day held more than 1,000 runs; the count is a floor');
if (info.private === false) {
  console.log('note: this repository is public; its standard runners are free and do not count against the plan');
}
if (month) {
  const elapsed = to - from;
  const projected = elapsed > 0 ? (total / elapsed) * (monthEnd - from) : total;
  if (allowance) {
    console.log(
      `month so far: ${n(total)} of ${n(allowance)} (${Math.round((total / allowance) * 100)}%); ` +
        `on course for about ${n(projected)} by the month's end at this pace` +
        `${projected > allowance ? ' — OVER the allowance' : ''}`,
    );
  } else {
    console.log(`month so far: ${n(total)}; on course for about ${n(projected)} by the month's end at this pace`);
  }
  console.log(
    'note: the allowance is shared by all the account\'s private repositories; GitHub\'s billing page is the final word',
  );
}
