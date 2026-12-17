# AGENTS.md

This public repository owns the **website, public engineering methodology/adaptation, compatibility catalog, profiles, capability map, offline CLI and official-installer adapter**. It does **not** own third-party Skill implementations, private governance material, customer data, production evidence, or customer repositories. Project-local rules remain authoritative. The 11-stage catalog remains the compatibility navigation. Execution of one task follows exactly one selected upstream workflow (`direct`, `ai-hero`, `spec-kit`, or `specialist`), not the 11-stage list.

## Required workflow

- Read README.md, docs/ARCHITECTURE.md, docs/METHOD.md, src/catalog.mjs, src/engine.mjs, tests before changes. For AI-native methodology or learning-content changes also read docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md, docs/methods/UPSTREAM-SOURCES.md, docs/methods/PROJECT-PILOT.md and docs/learning/START-HERE.md.
- For a catalog update, treat this repository's `src/catalog.mjs` as authoritative and validate with `validateCatalog()` plus `npm run verify`; `PROVENANCE` is historical provenance only. Do NOT copy private normative documents or SKILL.md bodies.
- Preserve the 11 unique stages and the four original routes as navigation. The 2026-11-30 catalog migration deleted the bundled Skills, `skill-kit`, `install-contract`, the workspace/starter generators, and the 14-skill count assertion; the remaining `SKILLS` entries are a read-only capability map, not installable artifacts. Do not reintroduce a bundled skill installer.
- `xander recommend` and `xander upstream` (fallback when not globally linked: `node <workbench>/tools/xander.mjs`) select and install one pinned upstream workflow. `upstream install` may use the network only with `--apply --confirm-reviewed`. Do not add a remote installer to the public site. Do not vendor upstream skill bodies. The official Claude plugin auto-updates; do not describe it as locked.
- Compatibility views (8 macro stages, 18 activities, delivery gates) must map back to the 11 canonical stages; never introduce a second lifecycle or state machine. Do not also run a second requirements or task system beside the selected upstream workflow.
- Per-route content lives in `src/route-packs.mjs`: readiness is PREFLIGHT, not a stage; gates are referenced from `ROUTE_SOPS` instead of copied. Regenerate `docs/routes/*.md` with `npm run routes:docs`; `npm run check` rejects drift.
- The external orchestration provider registry was retired on 2026-11-30: it was read-only, never executed, and the product does not own an Agent runtime. Do not reintroduce a provider registry, a second runtime, or a second lifecycle.
- Do not vendor third-party provider source, add an executable dependency, install a provider or log into an account without explicit owner approval and a licence review.
- Keep every exported evidence state NOT_RUN unless a different, explicit and verifiable evidence import is designed and independently audited.
- Never add a public client-side GitHub token, API secret, remote script installer or production deployment action.
- Run npm run verify. Code changes should also be smoke-tested with npm run dev and reviewed on mobile.
- An external target project's Coding Agent consumes this repository only through [docs/AGENT_ENTRY.md](docs/AGENT_ENTRY.md): it reads that file, runs `xander plan --target <dir>` (read-only, offline, no writes) and follows the derived `AGENT_EXECUTION_CONTRACT`. The contract is advisory guidance, not authorization, not a second task database, and not runtime enforcement; the target project's own AGENTS/rules win. `xander plan` must never write to the target, install anything or claim a workflow invocation. A target project's rule file points at `docs/AGENT_ENTRY.md` and the read-only `plan` command, not at the protocol body directly; after that one-time entry, daily use is a task intent alone (e.g. "re-verify the previous round's fixes").
- Change via topic branch/PR; keep accurate verification and outstanding UNKNOWNs. Do not claim UI screenshots or real-device tests without running them.

## Project boundaries

- All product code, signed releases, test reports and real client material stay in their owning project repositories or secured systems.
- This repository may generate Markdown and JSON drafts with safe profile names and dry-run commands only.
- Source commit and date in src/catalog.mjs are pinned metadata; they do NOT imply live synchronization.

## Repository governance

- **Merge conditions**: a PR merges only when the required `verify` check (Workbench checks) is green on its head commit, it has no conflicts with `main`, the PR template's verification section names commands and results, and no secrets or private data are included. `main` accepts changes only through pull requests; force pushes and branch deletion are blocked. Fix a failing check; do not bypass it.
- **Stacked PRs**: keep a downstream PR's base on its upstream branch. Retarget to `main` and wait for real Actions only after the upstream PR merges; never retarget early just to trigger CI.
- **Issue closure**: close only when every acceptance item has evidence in the issue (command, environment, exact SHA, result). `PLAN_ONLY`, `PARTIAL`, `NOT_RUN`, `BLOCKED` and `UNKNOWN` are not `DONE`. Keep the issue open with the remaining items listed rather than hiding a capability gap.
- **Issue format**: open issues from `.github/ISSUE_TEMPLATE/` so each one carries acceptance items with an evidence line, an out-of-scope section and the public-repository boundary. A free-form issue still has to satisfy the closure rule above before it closes.
- **Review requirement**: `main` requires the `verify` check but no approving review (`required_approving_review_count = 0`). This repository has a single maintainer, and GitHub does not let a PR author approve their own PR, so a required approval would block every merge. The substitute gates are the PR template's verification section, a green `verify` on the head commit, and the merge conditions above. Adding a second maintainer is the trigger to raise the setting.
- **Agent-authored PRs**: a PR opened by an agent merges only after the owner approves that specific PR. A green check, a merged sibling PR or a general instruction to "govern the repository" is not approval for that merge.
- **Branches**: short-lived `feat/` `fix/` `chore/` `docs/`; merged branches are deleted (`delete_branch_on_merge` is enabled). Do not force-push a shared branch, and keep a Dependabot branch while its PR is open.
- **Dependabot**: merge one PR at a time and re-check the next PR's diff and CI after each merge. Before merging, confirm the pinned SHA equals the upstream release tag, read the release notes for breaking changes, confirm no permission expansion, and require the `verify` check. Never batch-merge dependency PRs.
- **Evidence boundary**: a green CI run, a merged PR and a successful Pages deploy prove only this repository's build, tests and static publish. They are not real-project acceptance, real-device validation or customer sign-off.

## Acceptance

No evidence, no DONE. PR merged does not mean site published. Agent outputs are proposals until the user and project verify them.

## Evidence-driven delivery and drift control

- The approved intent/spec/acceptance criteria and selected upstream's native task records are authoritative; chat summaries, agent reports and new prompts are not authorization to change scope or close a task. Preserve stable requirement/task/finding IDs, update existing records in place, preserve residuals and Git history. Do not create a parallel task database or lifecycle.
- Implementation plans may change within approved contracts; changing goals, non-goals, acceptance thresholds or required gates requires a recorded owner decision with impact and rollback. Record new findings against existing IDs or as new scoped items; do not discard old findings.
- Writers report evidence ready, not independently accept high-risk changes. Reviewers inspect original contract, exact candidate SHA/diff, actual tests and runtime artifacts, including negative controls and test changes. Missing, skipped, mocked or stale evidence must not be promoted. Another model's agreement is not proof.
- Role protocol, acceptance contract/matrix and review-receipt templates, bounded remediation and stop gates: [requirement guard and independent acceptance](docs/methods/REQUIREMENT-GUARD-AND-INDEPENDENT-ACCEPTANCE.md). It adds no runtime; the target project's native records stay authoritative.
- One-line natural-language entry, risk-tier selection, P0–P3 evidence rules, bounded re-verification and stop gates: [bounded governance protocol](docs/methods/BOUNDED-GOVERNANCE-PROTOCOL.md). Host onboarding and capability limits: [cross-host onboarding](docs/methods/CROSS-HOST-ONBOARDING.md). Neither creates a second lifecycle or runtime. In this repository `CLAUDE.md` is the Claude Code entry; `AGENTS.md` is auto-loaded by Codex and Antigravity.
- Reuse project-local CI/permissions/checks, protect approved acceptance tests, apply risk-based governance and stop at approved delivery target. Workbench documents the protocol; it does not enforce it in every runtime. See [method](docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md) and [pilot](docs/methods/PROJECT-PILOT.md).

- Prefer the smallest sufficient change, not the fewest lines. Reuse proven mechanisms; avoid unsolicited abstractions, compatibility layers, flags, dependencies, cleanup and new reports. Preserve required security, error semantics, tests and acceptance. Before deleting apparently unused code or artifacts, verify consumers (including dynamic/remote entry points), retention, unique evidence, authorization and rollback. Keep current docs accurate; consolidate/retire stale context after acceptance instead of accumulating rules. Apply [artifact lifecycle](docs/methods/AI-NATIVE-SPEC-HARNESS-SKILLS-LOOP.md) and [bounded cleanup](docs/methods/BROWNFIELD-ENGINEERING.md) within the existing workflow.
