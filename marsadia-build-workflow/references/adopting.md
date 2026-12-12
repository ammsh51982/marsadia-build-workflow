# Adopting the workflow in a project

## The question to ask first

When the owner returns to a project that does not already follow this workflow, ask before
changing anything:

> "Shall we apply our default build workflow to this project, continue with its current way of
> working, or apply the workflow in stages?"

Give each answer a real-world example from that project, a recommendation, and what happens if
the question is left for later. Do not switch anything until he answers. A project is already on
the workflow when its `CLAUDE.md` names it or `docs/WORKFLOW.md` exists.

| Answer | What happens |
| --- | --- |
| **Apply** | The full installation (`installation.md`), then the next piece of work starts with a brief |
| **Continue** | Nothing changes. Record the answer so the question is not asked again every session; ask again only when the project reaches a natural turning point (a release, a new module) |
| **In stages** | The stages below, one at a time, each only on his word |

## Two one-word questions, once the workflow is in

Right after the workflow's files are in a project — whole or stage 1 — ask the owner's setting:
**plain** or **technical** (the question is in `SKILL.md`, "The owner's setting"). Record his one
word as `Owner mode:` in the project's `CLAUDE.md`. Skip it when his standing preference is
already known; record that preference instead.

When the chain is set up (stage 5, or a full installation), ask the second: **scheduled** or
**continuous** ("How sessions follow each other"). Record it as `Session mode:`. Unanswered means
`continuous`.

## The stages

Each stage is useful by itself and safe to stop after.

| Stage | What is added | What the project gains | Cost |
| --- | --- | --- | --- |
| 1. The record | `docs/STATE.md`, the `SessionStart` hook, `/wrap`, `docs/decisions/`, `docs/BACKLOG.md` | Sessions stop depending on chat history; decisions are written down | An hour; no change to the code |
| 2. The triage | Serious / Major / Minor in `CLAUDE.md`; a sweep file for findings | Only product questions reach the owner; small findings stop interrupting the work | None beyond stage 1 |
| 3. The gate | Pull requests into a protected main line, the automatic checks, the independent reviewer set up and proved (`references/codex-review.md`), `AGENTS.md` | Nothing reaches the live product unreviewed | A day to set up the checks; every change now goes through a pull request |
| 4. The brief and spec-kit | Briefs, the constitution, `/speckit-specify` → `/speckit-analyze`, phases | Rules are settled before building; acceptance tests in the owner's own words | The first brief takes longest; spec-kit must be installed |
| 5. The chain | The guard script, the chain task, check-ins | Building continues while the owner is away | Needs stages 1 to 4 first |

The minutes rules (`SKILL.md`, "Saving GitHub Actions minutes without losing accuracy") come with
stage 3, the first stage with automatic checks, and the pre-push guard with stage 1's `/wrap`.

## For an existing project

- Do not rewrite history. The first brief covers the next piece of work; what exists is described
  once, in a short "where the product stands" note under `docs/`.
- Write the constitution from the rules the project already keeps, not from wishes. A rule nobody
  can check is not a rule.
- If the project is close to a deadline or a trial, recommend stage 1 and stage 2 only until it
  has passed.
- `install.sh` never overwrites. Where a file exists (`CLAUDE.md` almost always does), merge the
  template's sections into it by hand and keep the project's own rules.

## For a new project

1. Installation steps 1 to 10, including the reviewer set up and proved.
2. A first, small slice: the skeleton, the checks, sign-in. Its purpose is to walk the whole loop
   once.
3. Then the product's slices, each from a brief.

## Saving GitHub Actions minutes in a project already under way

The owner made these rules standing for all his projects, so a project already on the workflow
takes them up without a new question. They change how work is pushed and checked, never what
is checked (R0).

1. **Measure before.** `node scripts/ci-minutes.mjs <owner/repo> --since <time> --until <time>`
   over a recent stretch of ordinary work (a week is enough), or `--month` for the month so far.
   Keep the numbers.
2. **One CI change, on a commit of its own.** In a single commit, and nothing else in it: the CI
   template's `records` job and the conditions it puts on `verify` and `isolation` (merged by
   hand into the project's own `ci.yml`, keeping every check it already runs), the three scripts
   (`pre-push-guard.mjs`, `ci-scope.mjs`, `ci-minutes.mjs`), the `prepare` line in
   `package.json`, and in `CLAUDE.md` the minutes section and the `**GitHub minutes:**` line.
   Check that the project's own record checks (generated counts and inventories) are what
   `npm run check:records` runs, and that no file the full CI reads or builds is on the records
   list of `ci-scope.mjs`.
3. **CI green.** The commit runs the full CI (it changes a workflow) and must be green. Then add
   `records` to the main line's required checks. Billing: an alert, never a stop (R9), set or
   approved by the owner.
4. **Measure after.** The same measure over the same length of ordinary work after the change.
   Record both numbers in an architecture decision record (`ADR-…`) and tell the owner in one
   plain line what the change saved.
5. **Prove the recommended rules.** R4, R5 and R6 stay *Recommended* until they have run for a
   full slice; then the project's record says so, and the skill's change list notes it.
