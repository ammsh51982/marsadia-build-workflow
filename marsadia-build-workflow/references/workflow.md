# Marsadia Build Workflow — the full workflow

Version 1.7.0 · Created by Dr. Ahmed Hegazy — a physician bringing AI into everyday healthcare, and the founder of Marsadia.

A workflow for building software with AI sessions when the owner decides the product and never reads code.
It is project-neutral: replace the names in angle brackets with your own.

Contents: 1 Roles · 2 Standing files · 3 The slice loop · 4 Spec-kit steps · 5 Phases · 6 Reviews ·
7 Findings · 8 Chained sessions · 9 Scheduled pieces · 10 Steering the chain · 11 The owner's part ·
12 Safeguards · 13 Saving GitHub Actions minutes

---

## 1. Roles

| Role | Who | Holds |
| --- | --- | --- |
| **Owner** | The person who decides what the product does | Every product and domain decision, the acceptance test, the word to merge |
| **Advisor chat** | One long-lived Claude chat acting as lead engineer | Briefs, spec-and-plan review, finding triage, steering the build sessions, the merge clicks on the owner's word |
| **Build sessions** | Fresh Claude Code sessions, one after another | Spec, plan, tasks, code, tests, records |
| **Independent reviewer** | Codex on the pull request | Code review and security review |
| **CI** | Automatic checks on every pull request | Lint, typecheck, tests, build, isolation or security suite |

The dividing line: anything that changes how a user works is the owner's decision. Everything else follows the owner's setting below.

### The owner's setting

Some owners are engineers. Right after the workflow is installed in a project, the owner is asked one question and answers with one word; the answer is recorded in `CLAUDE.md` as `Owner mode:`. It is not asked again, and he can change it at any time with the same word. Until he answers, sessions work as `plain`.

| | `plain` | `technical` |
| --- | --- | --- |
| Product and domain decisions | The owner's, in plain words with a real-world example | The owner's; technical words are fine |
| Technical decisions of consequence (architecture, the data model, a security trade-off, a new dependency, the shape of a Serious or Major fix) | Decided by the advisor chat, recorded, reported afterwards; never brought to him as an issue or a question | Brought to him as a decision, in technical words, with options and a recommendation |
| Small implementation details | Decided by the sessions | Decided by the sessions |
| Review findings | Only Minors reach him, as a short plain-words list | Every finding reaches him verbatim with its class |
| Acceptance | Steps in a browser | Steps in a browser; he may also read the pull request |

---

## 2. Standing files

| File | Purpose |
| --- | --- |
| `CLAUDE.md` | The rules every session must hold, and the workflow in short |
| `.specify/memory/constitution.md` | The full non-negotiable rules; spec-kit enforces them at plan and implement time |
| `docs/STATE.md` | Where the work stands. The only handoff between sessions; never a chat message |
| `docs/briefs/<slice>.md` | The owner-approved brief for each slice; the input to the spec |
| `docs/decisions/` | One record per owner decision (`OD-…`) and per architecture decision (`ADR-…`) |
| `docs/<slice>-SWEEP.md` | Every review finding of the slice, numbered, with its class and outcome |
| `docs/BACKLOG.md` | Work discovered but not approved |
| `docs/REVIEWER.md` | How the independent reviewer is set up, proved and used, and what reaches the owner when it is blocked |
| `specs/<slice>/` | Spec-kit output: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `tasks.md` |

---

## 3. The slice loop

The product is built one slice at a time. A slice is one piece a user can use end to end.

| # | Stage | What happens | Who | Output |
| --- | --- | --- | --- | --- |
| 1 | **Brief** | Product rules settled one decision at a time, each with options, a real-world example, a recommendation and what happens if deferred | Advisor chat writes; owner rules and approves | `docs/briefs/<slice>.md`, first decision record |
| 2 | **Opening** | Brief committed as the first commit on a new branch; draft pull request opened; spec-kit run in order | Build session | Spec, plan, tasks, analysis |
| 3 | **Spec-and-plan review** | The plan is read against the brief; engineering readings decided; only product-level readings go to the owner | Advisor chat | A decision record; the hold released |
| 4 | **Build** | The task list implemented phase by phase | Chained build sessions | Code, tests, migrations, a code review per phase |
| 5 | **Close phase** | Whole test suite on the hosted development environment; acceptance sheet and word list prepared | Build session | State: `ready-for-acceptance` |
| 6 | **Acceptance** | The owner runs the brief's tests in a browser, accepts the wording, rules on small findings | Owner, advisor chat driving | Acceptance record |
| 7 | **Closing session** | Owner's corrections and the slice's bundle of deferred fixes built | Build session | Final commit |
| 8 | **Security review and merge** | Security review requested on the final commit; on the owner's word the pull request is marked ready and squash-merged; production is built and checked | Advisor chat on the owner's word | Slice live |
| 9 | **Post-merge record** | A records-only pull request brings the state file, decision record and sweep true | Build session | Slice closed, branch deleted |

Rules of the loop:

- Never start a slice without an approved brief.
- Never expand scope mid-slice. Discovered work goes to `docs/BACKLOG.md`.
- The spec is written from the brief, never from scratch.
- Acceptance tests are steps a user performs in a browser. A test that needs reading code is written wrong.

---

## 4. Spec-kit steps (stage 2)

Run in this order, with a commit after each, pushed as section 13 (R1) says:

1. `/speckit-specify` — the brief becomes `spec.md`.
2. `/speckit-clarify` — only if the brief leaves something truly ambiguous.
3. `/speckit-plan` — `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`. Every claim about database behaviour is probed before it becomes a requirement.
4. `/speckit-tasks` — `tasks.md`, cut into phases, followed by a dependency pass (no task may depend on something a later phase builds).
5. `/speckit-analyze` — consistency check across spec, plan and tasks.

Then the session sets the hold `awaiting spec-and-plan review` and stops.
`/speckit-implement` begins only after the advisor chat releases the hold.
`/speckit-converge` is used when a session ended badly and the task list may be out of step with the code.

---

## 5. Phases inside the build (stage 4)

- `tasks.md` is cut into phases: usually one per rule or user story, each with its own database migration, plus a final Close phase.
- Each phase names the model that builds it.
- A phase is closed only when its tests are green and its migration is applied.
- A migration is proved three times: on a stand-in database inside the session, on a disposable database in CI, then applied to the hosted development environment.
- One hosted job at a time; never push while one is pending.
- A session continues into the next phase only if it has ample room to finish it and wrap.

---

## 6. Reviews and when they happen

| Review | Who | When | Gate |
| --- | --- | --- | --- |
| Brief | Owner | Before anything is built | No brief, no slice |
| Spec and plan | Advisor chat | After `/speckit-analyze`, before any implementing | Hold until released |
| CI | Automatic | Every push to the pull request | Must be green to merge |
| Code review (`@codex review`) | Independent reviewer, requested by the build session | At each phase's closing push, and at any push with a migration touching grants, policies or auth. Never on an ordinary push | Serious findings fixed before the next phase |
| Arithmetic check | Advisor chat, on the strongest model | Where a phase handles money or other calculation | Hold until released |
| Picture check | Advisor chat | After any phase that changes a screen: each built screen compared with the owner's chosen drawing, before the owner is called | Hold until released |
| Acceptance | Owner | After the Close phase | No merge without it |
| Security review (`@codex security review`) | Independent reviewer, requested in a comment of its own | After the acceptance corrections, on the final commit | Must return clean |
| Automatic reviews | Independent reviewer | Triggered when the pull request is marked ready | Wait for them to return before merging |

Notes on the reviewer:

- A push does not re-trigger a review. The triggers are opening the pull request, marking a draft ready, and an explicit comment.
- A comment asking for both reviews runs only the code review; ask for the security review separately.
- Every finding is reported verbatim (severity, file, lines, text) before anything is recorded or fixed.

### Setting up and proving the reviewer

When the workflow is applied to a project (in stages: with stage 3, the first stage that uses pull requests), Claude sets up Codex review in the owner's accounts — after one yes from him for those setting changes — and proves it with a real code review and a real security review on a real pull request (`scripts/check-codex.mjs`). The result is recorded as `**Reviewer:**` in `CLAUDE.md`; the session guard lets no slice be built until it is filled. Only barriers Claude cannot clear reach the owner. The standing answer is to get Codex working, and no slice is built meanwhile; a fresh Claude reviewer, or none, applies only if the owner picks it. The full procedure is in `docs/REVIEWER.md`.

Each review's depth (Light, Standard, Deep, Deepest) is picked by Claude from what the phase touches; for Deep and Deepest phases the request names the risky part, so Codex looks hardest there. Codex chooses its own model and effort, and every review runs on the owner's ChatGPT plan, with no API key and nothing billed separately. See section 10 of `docs/REVIEWER.md`.

---

## 7. What happens to a finding

The reviewer's own severity is recorded, but the class below decides the action.

| Class | Meaning | Action |
| --- | --- | --- |
| **Serious** | Breaks a non-negotiable rule, or reachable by a user in ordinary use | Fixed before anything is deployed or merged |
| **Major** | Needs a stolen credential, or two people acting on the same thing in the same instant | Fixed once per slice, in one bundle at the close |
| **Minor** | Needs a contrived sequence, touches one reader's one page, or is wording | Queued with its reasoning; built only on the owner's word |

- In `plain` mode, Serious and Major are handled without consulting the owner, unless the shape of the fix changes how a user works, and Minors reach him as a short plain-words list to approve queuing.
- In `technical` mode, every finding reaches him verbatim with its class, and the shape of a Serious or Major fix is his to decide.
- Findings are decided before they are fixed.

---

## 8. Chained sessions

A slice is built by a chain: fresh sessions, one after another, each picking up from `docs/STATE.md`.
No session carries memory; the repository is the memory.

### What one session does

1. **Setup.** Attach and clone the repository. Confirm it holds no database secret. Find the open slice (the open draft pull request) and read `docs/STATE.md` on that branch.
2. **Guard.** Run the guard script first. Stop in one line if:
   - another session's marker is open and the branch moved recently or a job is running;
   - "Needs the owner" holds a question the session's instructions do not answer;
   - a hold stands (spec-and-plan review, arithmetic check, picture check);
   - the slice is ready for acceptance.
3. **Mark.** Write the session marker into `docs/STATE.md`, commit and push it at once.
4. **Work by state.**
   - *No open slice, a brief supplied:* open the slice (section 4).
   - *A slice open:* build the next unbuilt phase (section 5), request the code review at its close, record and class the findings.
   - *A merge recorded, no record yet:* write the post-merge record.
   - *Nothing to do:* stop in one line.
5. **Wrap.** Commit at every natural step; push as section 13 (R1) says. Begin `/wrap` before a fixed time cap (for example 3.5 hours after the first marker). `/wrap` updates `docs/STATE.md`, clears the marker and pushes. Never force-push; if the branch moved, fetch and rebase, or stop.
6. **Report.** One short plain-words paragraph: what was done, what the reviewer found and its class, anything now needing the owner, what the next session will do.

### The handshake in `docs/STATE.md`

```
session-open: <timestamp> <session name>     or: none
slice-state:  spec-and-plan | building | needs-owner | ready-for-acceptance
phase:        <the open phase, the model it runs on, or the hold that stands>
```

### What a build session never does

- Merge, mark a pull request ready, or request the security review.
- Touch sign-in or project settings, deploy server functions, delete branches.
- Build queued Minors or anything outside the brief.
- Settle a layout or a product rule the owner did not choose.
- Invent domain content (rules, required fields, thresholds, terminology).
- Push while a hosted job is pending.

When a decision is the owner's, the session writes the question in plain words under "Needs the owner", with its recommendation, finishes only what does not depend on it, and wraps.

---

## 9. Scheduled pieces

| Piece | What it does | Schedule |
| --- | --- | --- |
| **The chain task** | Starts a fresh build session with the standing instructions. Auto-approve; its final paragraph is pushed to the owner's phone | Either automatic every few hours, or started by hand by the advisor chat |
| **Check-ins** | One-off reminders the advisor chat sets for itself to read the repository while a session runs, each carrying the state forward to the next | Every 30 to 60 minutes while a session is running |
| **Daily email check** | A read-only morning session that reads the repository's notification emails and reports only what is still failing, plus security and billing notices | Once a day |

### How sessions follow each other — the owner's second setting

Right after installation the owner is asked a second one-word question; the answer is recorded in `CLAUDE.md` as `Session mode:`. Unanswered means `continuous`. He can change it at any time with the same word; the advisor chat then switches the chain task's schedule on or off and tells him.

| | `scheduled` | `continuous` |
| --- | --- | --- |
| The chain task | Has a schedule — every five hours by default | No schedule; the advisor chat fires each session |
| When the next session starts | At the next fixed time | As soon as the last one has finished |
| Check-ins | Not needed for firing; the advisor chat reads the results and does its reviews when the owner next opens the chat | Every 30 to 60 minutes while a session runs |
| Idle time between sessions | Up to the schedule's interval | Up to one check-in interval |
| What it asks of the owner's plan | Less: sessions are spaced out | More: sessions run back to back, and the advisor chat must stay active |

The time rules, in both modes:

| Rule | Number |
| --- | --- |
| Longest a session works before it must begin `/wrap` | 3.5 hours after its first marker |
| After a hand firing, confirming the session started | Within 5 minutes |
| A marked session that has pushed nothing is treated as possibly stuck after | 60 minutes |
| A new session refuses to start if another's marker is open and the branch moved within | 90 minutes |
| A marker is read as stale after | 5 hours |

---

## 10. How the advisor chat steers the chain

- **Rulings travel in the instructions.** The owner's answers are written into the chain task's standing instructions, or sent as the extra message of a hand firing. The session records them in a decision record.
- **The model is set on the task.** A default model builds; the advisor chat switches to the strongest model for the sessions it names, then back, and tells the owner each switch. Which model builds a phase is never the owner's question.
- **Holds are released by hand.** The advisor chat does the review or check itself, then fires the chain with the release.

At each check-in the advisor chat reads the commits, the checks, the marker and any new review, then acts:

| What it finds | What it does |
| --- | --- |
| Marker open, last push recent | Waits; tells the owner nothing |
| Marker open, no push for over an hour | Tells the owner and asks him to look at the session |
| Marker clear, phases left, no hold | `continuous`: fires the next session at once and confirms within minutes that it started. `scheduled`: leaves it to the next fixed time |
| A hold stands | Does the review or check, then releases it |
| New findings | Checks the class; Minors go to the owner as a short list |
| A question under "Needs the owner" | Brings it to the owner with options, an example and a recommendation |
| Ready for acceptance | Tells the owner and offers the sitting |
| The first check of a week | Measures the month's GitHub minutes against the plan's allowance and tells the owner in one plain line (section 13, R8) |

The state of the work is always read from the repository, never from a timer or a schedule.

---

## 11. The owner's part

| Moment | What the owner does |
| --- | --- |
| Brief | Answers each decision; approves the brief |
| During the build | Nothing, unless a product question appears |
| Acceptance | Signs in, judges each test, accepts the wording, rules on Minors |
| Security review | One word to request it |
| Merge | One word; the advisor chat does the clicks |
| Post-merge record | One word to merge it |

Every decision is brought as: the question, two or three options, the consequence of each with a real-world example, a recommendation, and what happens if it is deferred. In `technical` mode he also receives the technical decisions of consequence, in technical words.

---

## 12. Safeguards

Each safeguard carries a status. **Proven** means it has run in a real project. **Recommended** means it is
the right rule by analysis but has not yet been run for a full slice; treat it as the default and record
what happens the first time it is used.

| # | Safeguard | Status |
| --- | --- | --- |
| 1 | **No step may depend on a rate-limited model.** A slice opens on the default model; the spec-and-plan review is the safeguard | Recommended |
| 2 | **Test data is made for the day of acceptance.** Never tie a test to a fixed weekday or date | Recommended |
| 3 | **Wait for the automatic reviews before merging.** A finding should never arrive after the merge | Recommended |
| 4 | **Keep acceptance in the browser.** Loading test data and release steps should not need the owner's own computer | Recommended |
| 5 | **A drawing governs a screen.** Any screen the owner chose from a drawing is checked against it before he looks; any arrangement he has not drawn is listed for him, never settled by a session | Proven |
| 6 | **Give the queue of Minors a date.** Decide with the owner when queued items are cleared, or the list only grows | Recommended (the owner's decision in each project) |
| 7 | **Separate the live site from the test area** before the first real user's data | Recommended |

---

## 13. Saving GitHub Actions minutes without losing accuracy

The automatic checks run on GitHub's machines and are paid for in minutes from the owner's plan. In
the project these rules were drawn from, twelve days of a month used more minutes than the plan
allows in a whole month; nine in ten went to the automatic checks on every push, and about a third
of those to runs that failed. These rules spend fewer minutes and never pay for it with accuracy.
They hold in every project on this workflow, on the owner's decision.

Each rule carries a status, as the safeguards do: **Recommended** is the default, to be confirmed
the first time it runs for a full slice in a real project; **In force** needs no proving.

| # | Rule | Status |
| --- | --- | --- |
| R0 | **Accuracy first.** Never skip, weaken, sample or delay a check that decides whether the work is correct in order to save minutes. If in doubt, run the check. A saving that would lower accuracy is refused | In force |
| R1 | **Push less often.** Commit at every natural step, but push only when a group of tasks is done, when a job or a review needs the pushed head, or after 45 minutes of work at the latest. Commits that only change records travel with the next push | In force |
| R2 | **Test locally first.** Before each push, run locally what the change touches — lint, typecheck, unit tests, and database tests on a local stand-in where the project has one — so the pushed CI confirms rather than discovers | In force |
| R3 | **Pre-push guard.** A git pre-push hook, installed for every clone by the `prepare` script and also run by `/wrap`, refuses a push whose generated records (state-file counts, generated inventories) are out of date. Never push with `--no-verify` | In force |
| R4 | **Records-only pushes run only record checks.** When a push changes only records (state file, review notes, decision records, briefs, specs, word lists), CI runs only the quick record checks. Code, migration, test, workflow and dependency changes run the full CI. The push that closes a phase always runs the full CI | Recommended |
| R5 | **Cancel superseded runs.** A newer push cancels the older CI run on the same branch. NEVER cancel or re-run a database apply job, a backup, a restore test, a scheduled night job, or anything that writes to a hosted system | Recommended |
| R6 | **Cheaper machines and caching.** Run light jobs (record checks, lint) on the cheapest GitHub runner that fits, and cache dependency installs. Never move a correctness check to a machine where it cannot run fully | Recommended |
| R7 | **Heavy and hosted jobs.** One hosted job at a time; an apply job runs the phase's named tests as its smoke; the whole hosted suite runs once at each phase's close (and with any change to permissions, policies or sign-in); the whole mutation pass, where the project has one, runs once per slice, at the close | In force |
| R8 | **Measure.** Every `/wrap` reports the session's job minutes per workflow, and separately the minutes lost to runs that failed only on stale records. The advisor chat reports the month's total against the plan's allowance to the owner, in plain words | In force |
| R9 | **Money safety.** The owner's GitHub billing uses an alert, never a hard stop that could halt backups or night jobs. Ask the owner before changing any billing setting | In force |

### How each rule is carried out

- **R1.** The session marker is still pushed at once: other sessions read it. A push is also due
  when the code review is requested (the reviewer reads the pushed head) and before `/wrap` ends
  the session. The 45-minute limit keeps the "no push for over an hour" sign of a stuck session
  (sections 9 and 10) true.
- **R2.** The commands are the project's own, listed under "Stack and commands" in `CLAUDE.md`.
  A local run that fails is fixed before the push, not after.
- **R3.** `scripts/pre-push-guard.mjs` checks that the task count in `docs/STATE.md` ("N of M
  tasks" under "Current slice") matches the ticks in the slice's `tasks.md`, and runs the
  project's own `npm run check:records` where `package.json` has one (for example, that a
  generated inventory is current). `"prepare": "node scripts/pre-push-guard.mjs --install"` in
  `package.json` installs the hook on every install; a project without `package.json`, and every
  cloud session, runs `--install` at setup. A refused push is answered by bringing the records up
  to date and committing them.
- **R4.** The CI's `records` job runs first, on every push, and decides with
  `scripts/ci-scope.mjs`. The answer is "records only" only when the push simply added commits,
  every changed file is a record, no commit carries `[full-ci]`, and the full CI passed on the
  head before it — so a red, cancelled or missing verdict is never carried forward. Anything
  else, an error included, runs everything. Records are the Markdown files of the state file,
  the sweeps, the decision records, the briefs, the backlog, the acceptance sheets and word
  lists, and the spec-kit documents; a file that anything in the full CI reads or builds is not a
  record, and comes off the list. The commit that closes a phase carries `[full-ci]` in its
  message. The branch rule on the main line requires `records` beside `verify` and `isolation`.
- **R5.** The CI template's `concurrency` setting cancels a superseded run of the checks only.
  Jobs that apply migrations, back up, test a restore, run at night or write to a hosted system
  live in workflows of their own, without `cancel-in-progress`, and are never cancelled or
  re-run by hand; a failed one is read and reported, and the next step is decided from what it
  did.
- **R6.** The `records` job runs on the cheapest runner GitHub offers (one CPU, a 15-minute limit
  at the time of writing). `verify` and `isolation` keep a full machine; a disposable database
  needs one. Where lint is a job of its own it runs on the cheapest runner; it stays inside
  `verify` where a separate job would cost more than it saves (GitHub rounds each job up to a
  whole minute, and a new job repeats the install).
- **R7.** Section 5's rules for hosted jobs stand. The phase's named tests are the ones its tasks
  list; the whole suite and the mutation pass run at the moments the rule names. R0 still holds:
  where there is doubt, they run.
- **R8.** `/wrap` runs `node scripts/ci-minutes.mjs <owner/repo> --since <the first marker's
  time> --branch <branch>` and writes its result in one line of the session's report. The advisor
  chat runs `node scripts/ci-minutes.mjs <owner/repo> --month --allowance <minutes>` at its first
  check of each week, and tells the owner in one plain line where the month stands against the
  allowance. If the month is on course to pass it, the same line says what is being cut — never a
  check that decides correctness. The allowance and the alert are recorded in the
  `**GitHub minutes:**` line of `CLAUDE.md`. The script counts as GitHub does (each job rounded
  up to a whole minute; Windows jobs twice, macOS ten times; self-hosted not at all); the plan's
  allowance is shared by all the account's private repositories, a public repository's standard
  runners are free, and GitHub's billing page is the final word.
- **R9.** A billing alert warns; a hard stop would also stop backups and night jobs. The advisor
  chat asks the owner before any billing setting is changed, and the owner makes the change or
  approves it.

### Adopting them in a project already under way

Apply R0–R9 in one CI change, on a commit of its own: the CI template's `records` job and its
two conditions on `verify` and `isolation`, the three scripts, the `prepare` line, the minutes
section and the `**GitHub minutes:**` line in `CLAUDE.md`, and `records` added to the main line's
required checks. The CI must be green on that commit. Measure the minutes before and after with
`ci-minutes.mjs`, over the same length of work on each side, and record both numbers in an
architecture decision record (`ADR-…`). Details: the skill's `references/adopting.md`.
