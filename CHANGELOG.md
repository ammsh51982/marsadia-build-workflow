# Changelog

## 1.7.0 — 12 December 2026

- **Saving GitHub Actions minutes without losing accuracy**, on the owner's decision of 12 December
  2026: "make these measures global in all my projects". In the owner's main project, the first
  twelve days of the month used about 3,650 minutes against a 3,000-minute plan; nine tenths of it
  was the automatic check on every push, and about a third of that was runs that failed. A new
  section in `SKILL.md` and section 13 of `references/workflow.md`: R0 accuracy first; R1 push
  less often (at the latest every 45 minutes); R2 test locally first; R3 a pre-push guard; R4
  records-only pushes run only the record checks; R5 superseded runs cancelled, never a database
  apply, backup, restore test, night job or hosted write; R6 cheaper machines and cached installs;
  R7 heavy and hosted jobs at named moments; R8 minutes measured at every `/wrap` and reported to
  the owner each week; R9 billing alerts, never a hard stop. R4, R5 and R6 are *Recommended*
  until a project proves them.
- New scripts: `pre-push-guard.mjs` (R3: the task count in the state file and the project's own
  `check:records`; installed by `prepare`), `ci-scope.mjs` (R4: records only only when every
  changed file is a record, no commit carries `[full-ci]`, and the full CI passed on the head
  before; any doubt or error runs everything), `ci-minutes.mjs` (R8: minutes per workflow as
  GitHub counts them, the minutes lost to runs that failed only on out-of-date records, and the
  month against the allowance). `install.sh` places them.
- Templates: the CI gains a `records` job on the cheapest runner, which `verify` and `isolation`
  follow; `CLAUDE.md` gains the minutes section and a `**GitHub minutes:**` line; `/wrap` measures
  the session's minutes and runs the guard before it pushes; the chain task and the check-in carry
  the rules; the weekly report of the month joins the advisor chat's check-ins.
- Adoption in an existing project: R0–R9 in one CI change on a commit of its own, the CI green,
  the minutes measured before and after (`references/adopting.md`).
- **Two older lines are replaced by the new rules, and say so:** "commit and push at every natural
  step" (and "commit and push after each" spec-kit step) now reads "commit at every natural step,
  push as R1 says"; the installation's "a monthly budget with a stop" now reads "a billing alert,
  never a hard stop" (R9). Every other rule reads as before.

## 1.6.0 — 20 November 2026

- **The deep review and the OpenAI API key are removed, on the owner's decision.** Every review runs
  on the owner's ChatGPT plan, through Codex on GitHub; nothing is billed separately. Gone: the
  workflow template `codex-deep-review.yml`, the `deep` modes of `check-codex.mjs`, the setup step
  that asked for an API key, and their rows in the guides.
- Kept: the automatic depth (Light, Standard, Deep, Deepest), which now only decides what Codex is
  pointed at — a focus line naming the risky part for Deep and Deepest phases, at no extra cost.
  Codex chooses its own model and effort.
- Kept: the standing answer A, get Codex working, when the reviewer is blocked.

## 1.5.0 — 20 November 2026

- **The deep review works from cloud sessions.** It now runs OpenAI's official Codex action on
  GitHub's own machines (new template `.github/workflows/codex-deep-review.yml`), at the effort
  the depth asks for, started by `check-codex.mjs <owner/repo> deep <pr> <effort>` from any
  session. It replaces the command-tool pass that needed Codex signed in on the owner's computer.
- It needs an OpenAI API key, billed separately from ChatGPT, with a monthly limit the owner sets:
  one yes at setup, and the owner pastes the key as the Actions secret `OPENAI_API_KEY` himself.
  No session ever sees the key.
- **The standing answer to a blocked reviewer is A, get Codex working:** no slice is built
  meanwhile, and a barrier reaches the owner as what he needs to do. B and C apply only if he picks
  one.
- `check-codex.mjs` gains `deep` and `wait <pr> deep`.

## 1.4.0 — 20 November 2026

- **How deep each review goes, picked automatically.** Claude gives every review a depth from what
  the phase touches — Light, Standard, Deep, Deepest — and records it on the sweep. The owner is
  never asked.
- On GitHub, OpenAI chooses Codex's model and effort and offers no setting, so the depth steers
  what Codex looks at: a focus line naming the risky part for Deep phases.
- Where the Codex command tool is already signed in, Claude adds a second review with the effort
  set by the depth (`high` for Deep; `xhigh`, or `max` where offered, for Deepest), leaving the model
  on Codex's default. The owner's sign-in is never placed in a cloud session.
- `check-codex.mjs review` takes `--focus "<text>"` for a Deep code review.
- New section 10 of the reviewer guide.

## 1.3.0 — 20 November 2026

- **The reviewer, set up and proved.** When the workflow is applied to a project (in stages: with
  stage 3), Claude sets up Codex review in the owner's accounts after one yes for those settings,
  and proves it with a real code review and a real security review on a real pull request. The
  result is recorded as `**Reviewer:**` in `CLAUDE.md`.
- New `references/codex-review.md` (copied into projects as `docs/REVIEWER.md`): what Codex review
  gives, what it needs, setup, proof, use, what to do when a review does not come, and the one
  decision that reaches the owner when Codex cannot be used — get Codex working, a fresh Claude
  reviewer meanwhile, or no reviewer.
- New `scripts/check-codex.mjs`: `look` (read only), `review` (posts a bare request and waits) and
  `wait`; it recognises Codex's answers, its start signal and its "create an environment" barrier.
- The session guard stops any building while the reviewer is not yet confirmed; opening a slice may
  go ahead.
- `AGENTS.md` template: the review rules now sit under `## Code Review Rules`, as Codex's current
  documentation names the section.

## 1.2.2 — 18 November 2026

- The terms of use stated, on the author's decision: anyone may install the skill and use the
  workflow on their own projects without asking; sharing a copy or publishing a changed version
  needs the author's permission. All rights otherwise reserved.
- A contact address for permission and questions: marsadia.co@gmail.com.
- The same terms now travel inside the skill itself, so a copy installed anywhere carries them.

## 1.2.1 — 18 November 2026

- Prepared for publication: the download commands carry the repository's real address, the
  "private" notes are removed, and the README states that no licence has been chosen yet.
- Checked before publication: no project, clinic or account details in any file or past version.

## 1.2.0 — 17 November 2026

- **The session mode.** A second one-word question after installation: `scheduled` (sessions start
  at fixed times, every five hours by default) or `continuous` (the next session starts as soon as
  the last one finishes, with check-ins by the advisor chat). Recorded as `Session mode:` in the
  project's `CLAUDE.md`; unanswered means `continuous`.
- `install.sh` asks both questions (or takes the words as arguments) and writes the answers.
- The workflow now lists the chain's time rules in one table.

## 1.1.1 — 17 November 2026

- Installation: how to make the workflow the default for every project (the account copy, the
  personal skills folder, and one line in `~/.claude/CLAUDE.md`).
- The author's credit added to the skill, the workflow and the README.

## 1.1.0 — 17 November 2026

- **The owner's setting.** Right after installation the owner is asked one question and answers with
  one word, `plain` or `technical`. In `plain` mode technical matters are decided by Claude and
  reported, and only product decisions reach the owner, in plain words. In `technical` mode the
  technical decisions of consequence and every review finding also reach him, in technical words.
  Recorded as `Owner mode:` in the project's `CLAUDE.md`; unanswered means `plain`.
- `install.sh` asks the question (or takes the word as its second argument) and writes the answer.
- The skill, the workflow, the `CLAUDE.md` template, the chain task and the check-in follow the setting.

## 1.0.0 — 17 November 2026

The first version, generalised from the workflow that built a live multi-slice product.

- The slice loop: brief, spec-kit opening, spec-and-plan review, phased build, close, acceptance,
  security review and merge, post-merge record.
- Reviews and their moments; the Serious / Major / Minor triage.
- Chained sessions with the session guard; the chain task, check-ins and the daily email check.
- The adoption question for an existing project: apply, continue, or apply in stages.
- Templates, `install.sh`, and installation instructions checked against spec-kit 1.4.1.
- The guard now also stops on a hold (`phase: awaiting …`) unless run with `--released`; in the
  source project that rule lived only in the chain's instructions.
- Safeguards: one proven (the picture check), six recommended and to be confirmed in use.
