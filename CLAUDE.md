# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

The normative project instructions are in [AGENTS.md](AGENTS.md); this file adds navigation and the build/test mechanics. When they conflict, AGENTS.md wins.

## Governance entry

- [docs/methods/BOUNDED-GOVERNANCE-PROTOCOL.md](docs/methods/BOUNDED-GOVERNANCE-PROTOCOL.md) — the bounded development, audit and delivery protocol: natural-language intent → governance tier → contract → evidence → targeted re-verification → stop.
- [docs/methods/CROSS-HOST-ONBOARDING.md](docs/methods/CROSS-HOST-ONBOARDING.md) — how each host loads rules, and what each host can and cannot reach.
- [docs/requirements/2026-12-17-wb-bounded-governance-protocol.md](docs/requirements/2026-12-17-wb-bounded-governance-protocol.md) — the R01–R15 acceptance matrix with current evidence status.

One-time setup is this file plus the imported `AGENTS.md`; both load automatically. After that, daily use is a single task intent, for example `帮我复验上轮修复` ("re-verify the previous round's fixes"). Resolve the intent, load only the rule slice it needs, and apply the protocol's stop conditions; do not ask the user for skill names, paths or commands.

For an external target project the same protocol applies through one constrained path: read `docs/AGENT_ENTRY.md`, then run the read-only `xander plan --target <dir>`. The target project's own rules always win.

## What this repository is

The current owner of the engineering runtime: 11-stage lifecycle, task routing, Profiles, capability map, `xander` CLI, evidence model and the static Workbench site. The old Engineering OS is historical provenance only and must not become a runtime dependency.

Two runtimes share one catalog:

- **Browser app** — [index.html](index.html) → [src/app.mjs](src/app.mjs). Static, no network, no filesystem, CSP `default-src 'self'` / `connect-src 'none'`. Everything it imports must be browser-safe.
- **Node CLI** — [bin/xander.mjs](bin/xander.mjs), [tools/xander.mjs](tools/xander.mjs), [tools/project-probe.mjs](tools/project-probe.mjs). Imports `src/`; the reverse never happens.

Prose documentation is Chinese; code, comments, CLI output, test names and commit messages are English.

## Commands

Node ≥ 20 (CI uses 22; local 24 also passes). Zero runtime dependencies — there is nothing to `npm install` and you should not run it.

~~~bash
npm run verify   # check + dependency scan + security gate + full test suite
npm run check    # catalog validation + required files + required DOM ids + legacy-flag guards
npm test         # node:test over test/*.test.mjs
npm run security # secret-scan gate; fail-closed, redacted
npm run scan     # rejects active runtime references to the retired repositories
npm run build    # writes dist/ from an explicit allowlist, then audits it
npm run dev      # http://127.0.0.1:4173 (PORT overrides); refuses tools/, test/, dotfiles
~~~

~~~bash
npm run probe -- --target ../your-project --type saas --output project-baseline.json
npm run xander -- playbook --json
npm run xander -- status --target ../your-project
npm run xander -- plan --target ../your-project --type saas --task feature --requirement approved --requirement-ref SPEC-001 --json
# fallback without npm link: node tools/xander.mjs <command>
~~~

Single test file, or a single test inside it:

~~~bash
node --test test/engine.test.mjs
node --test --test-name-pattern="catalog contains" test/engine.test.mjs
~~~

`npm run verify` does **not** run `build` or the site smoke test. CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs `check → scan → security → test → build`, then boots the dev server and asserts `tools/check.mjs` is not served. Run `npm run build` before claiming a publishing change is done.

`npm run scan` fails on any *active* reference to the retired repositories, including a legacy `--source` flag pointing at a relative clone. Historical mentions are only allowlisted in `src/catalog.mjs`, `README.md`, `docs/MIGRATION.md`, `docs/ARCHITECTURE.md`, `migration/*`, and `test/` — new prose must not cite the old repo outside them.

## Architecture

Data flows one way:

~~~text
catalog (frozen constants)
  → routing (composeRoute: type × task × mode × tier → stages + capability map)
  → engine (assemble / validateCatalog / Markdown+Manifest export)
  → handoff (per-stage notes, DRAFT_NOT_EXECUTED)
~~~

`delivery.mjs` (8/18 view) is a **read-only compatibility layer**; `validateCatalog()` calls `validateDelivery()`, so it is validated even though nothing depends on it. The provider orchestration registry (`orchestration.mjs`) was retired on 2026-11-30. The bundled skill installer, `install-contract`, and the workspace/starter generators were deleted in the same migration. `identity.mjs` is shared by handoff; `engine.mjs` must not import browser-only modules.

Invariants enforced by code, not convention:

- **Counts are assertions where they are stable.** 11 stages / 13 tasks / 17 profiles / 4 route types are checked in [src/engine.mjs](src/engine.mjs) and [test/engine.test.mjs](test/engine.test.mjs). The capability map has no fixed count; it is navigation only.
- **Route packs are generated.** Per-route readiness, stage flow, gates, negative cases and skill emphasis live in [src/route-packs.mjs](src/route-packs.mjs). After editing it run `npm run routes:docs`; `npm run check` fails on drift in [docs/routes/](docs/routes/).
- **The 8 macro stages / 18 activities must map back onto the 11 canonical stages exactly once**, and each activity has exactly one primary Skill. This is `validateDelivery()` inside `validateCatalog()`.
- **No Agent runtime.** The external provider registry was retired; the workbench selects and installs one upstream workflow and does not manage execution providers.
- **Default states are the safety contract:** evidence starts `NOT_RUN`, generated artifacts are `DRAFT_NOT_EXECUTED`, the capability map is `TAXONOMY`, imported reports are `IMPORTED_NOT_TRUSTED`. `VERIFIED` is terminal and requires command + result + artifact in an executed layer; nothing promotes it automatically — not CI, not a merged PR, not a successful provider plan.

## Adding browser code

A new module in the browser bundle needs four coordinated edits; missing any one fails `check` or `build`:

1. Import it from [src/app.mjs](src/app.mjs) — `build` rejects any `node:` import reachable from the entrypoint.
2. Add it to `FILES` in [tools/build-site.mjs](tools/build-site.mjs) — anything published outside that allowlist is an error, and the built `catalog.mjs` may not contain `node:fs` / `node:path` / `child_process` / `process.env`.
3. Add it to the `required` list in [tools/check.mjs](tools/check.mjs).
4. Any new UI region needs its `id` in `index.html` and in the `essential` list in `check.mjs`.

`index.html` must keep `src="./src/app.mjs"` and `<meta name="workbench-commit">`; `catalog.mjs` must keep `buildSha: "UNKNOWN_UNTIL_BUILT"` — the build substitutes both.

## Where to look

- [src/catalog.mjs](src/catalog.mjs) — lifecycle, tasks, profiles, capability map, route SOPs, maturity/tier data. The single source of truth.
- [src/agent-contract.mjs](src/agent-contract.mjs) — pure, browser-safe `AGENT_EXECUTION_CONTRACT` composition consumed only by `xander plan` (not published); driven by [tools/agent-cli.mjs](tools/agent-cli.mjs) and [tools/native-progress.mjs](tools/native-progress.mjs).
- [src/routing.mjs](src/routing.mjs) — type × task × mode × tier → stages, capability map and evidence plan.
- [src/engine.mjs](src/engine.mjs) — plan composition, export and catalog validation.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — ownership layers, dependency direction, evidence model, browser security.
- [docs/METHOD.md](docs/METHOD.md) — the 8/18/11 compatibility view and delivery gates.
- [docs/COLLABORATION.md](docs/COLLABORATION.md) — collaboration modes and human gates; the provider registry was retired.
- [docs/ROADMAP.md](docs/ROADMAP.md) — current status; check it before claiming something is implemented.
- [docs/learning/START-HERE.md](docs/learning/START-HERE.md) — learning entry (18-activity guide, stage-to-skill matrix, prompts, L1–L6 routes).
- [docs/methods/](docs/methods/) — canonical local synthesis, pinned upstream sources, product/Agent design, Skill factory, pilot SOP.

## Rules that matter here

- Generated artifacts stay `DRAFT_NOT_EXECUTED`; evidence starts `NOT_RUN`.
- The 8 macro stages / 18 activities are a compatibility view; they must map back to the 11 canonical stages and must not become a second lifecycle or state machine.
- The external orchestration provider registry was retired on 2026-11-30; do not reintroduce it. One task follows one selected upstream workflow.
- Do not add a runtime dependency on `X-SuperPlay-AI-Engineering-OS`.
- Do not add client-side tokens, remote installers or deployment actions.
- Project-local rules in a target repository win over the advisory Git/playbook guidance.
- `main` accepts changes only through PRs whose required `verify` check is green on the head commit; never force-push or bypass the check. Merge Dependabot PRs one at a time.
- `docs/` is never published — the public artifact is only `index.html`, `styles.css`, `src/`, `.nojekyll` and `LICENSE`.
- Run `npm run verify` and review mobile layout (screenshots at desktop and ~390px, not code-reading) before claiming UI changes are complete.
