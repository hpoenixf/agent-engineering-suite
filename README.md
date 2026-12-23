# Agent Engineering Suite

[简体中文](README.zh-CN.md)

[Roadmap](ROADMAP.md) · [Two writers, one file](docs/handoff.md) · [First contributions](CONTRIBUTING.md)

[Read the complete introduction](https://hpoenixf.com/fundlix-article/en/articles/agent-engineering-suite) · [中文介绍](https://hpoenixf.com/fundlix-article/articles/agent-engineering-suite)

A task is marked done. Does the cited evidence file exist? **Agent Engineering Suite** gives people and coding agents standalone tools for questions like this. Start with one read-only check; add a Skill or plugin only if you need it.

## Try one check without a key or an account

With Node **22.x, 24.x or 26.11.1–26.x**, run the published demo without cloning the repository:

```sh
npx --yes @fundlix/suite@0.4.0 demo
```

The first download needs npm registry access. From a checkout, `node bin/agent-engineering-suite.mjs demo` runs the same check without installing the package. The pinned 0.4.0 command is the verified public package; to try the newer 0.5.0 source candidate before publication, use the [offline archive](docs/npm-preview.md).

This runs the actual `spec-flow` linter against a fictional checked-off task, an observation and its local artifact. Look for `"issues": []` and `"structuralOnly": true`. `"semanticQuality": "unverified"` is intentional: a file exists, but the check does not establish that the work is good. No model call, database, file change or plugin installation.

## Install Skills in one project

From your project directory, open the [@fundlix/suite](https://www.npmjs.com/package/@fundlix/suite) menu. Check the target and selected Skills, then confirm with **y** or press Enter to cancel.

```sh
npx @fundlix/suite init
```

Try a read-only check with `npx @fundlix/suite demo`. To pin the version for a team, use `npm install -D --save-exact @fundlix/suite`. An [offline package](docs/npm-preview.md) also works.

| Mode | What the project gets | Choose one command |
|---|---|---|
| Starter (default) | Just `spec-flow` for task evidence | `npx @fundlix/suite init starter --apply` |
| Custom | Any selection, such as decision history and code review | `npx @fundlix/suite init custom history,code-review --apply` |
| Full | All ten Skills | `npx @fundlix/suite init full --apply` |

Installing the npm package activates zero Skills. Omit `--apply` above to preview. Only selected Skills are copied to this project's `.agents/skills`. You can add more later without overwriting existing Skills. Avoid installing the same Skill as both a standalone and a Codex plugin.

[Update or remove Skills](docs/installation.md) · [Contribute one small, testable change](CONTRIBUTING.md) · [Test Spec Flow in an empty project](docs/portability-check.md)

[Fundlix](https://github.com/hpoenixf/fundlix) runs research; [Fundlix Data](https://github.com/hpoenixf/fundlix-data) retrieves dated observations; [Fundlix Eval](https://github.com/hpoenixf/fundlix-eval) grades saved answers. Use this suite to check the evidence attached to the engineering change. Installing one does not require installing the other three yourself.

[Try the checkout commands and community examples](ROADMAP.md#checkout-examples)

## Check a project and find a decision

```sh
npx @fundlix/suite doctor
npx @fundlix/suite history search --query "retry"
```

The read-only doctor accepts a CLI-only project. Add `--require spec-flow,history --json` in CI to require those two Skills. Search returns Markdown paths and line numbers. Start an empty history with `history init`. See [upgrade and CI examples](docs/project-checks.md).

## Modules

| Module | Actual delivery |
|---|---|
| [spec-flow](skills/aes-spec-flow/SKILL.md) | Original structural evidence CLI, schema/tests and lifecycle skill |
| [history](skills/aes-history/SKILL.md) | Original decision-history CLI, protected manual notes and reusable views |
| [architecture](skills/aes-architecture/SKILL.md) | Owner/deletion, contract, lifecycle and hotspot audits; report guidance |
| [grilling](skills/aes-grilling/SKILL.md) | Consequential design-tree decisions and delivery staging |
| [code-review](skills/aes-code-review/SKILL.md) | Independent standards and originating-spec review axes |
| [docs-maintenance](skills/aes-docs-maintenance/SKILL.md) | Canonical-source sync and authorization-aware cleanup planning |
| [maturity](skills/aes-maturity/SKILL.md) | Generic rubric plus optional generic 24/28/16 calculators; no private scores |
| [roadmap](skills/aes-roadmap/SKILL.md) | Independent evidence-linked ownership, dependency and status tracking |
| [workflow](skills/aes-workflow/SKILL.md) | Optional routing plus acceptance/release/handoff templates |
| [ops](skills/aes-ops/SKILL.md) | Inspect host claims and outcomes, or draft an Issue title offline |

### Did the host pick up the request?

From this checkout, run `node bin/agent-engineering-suite.mjs ops status skills/aes-ops/example.json`. Replace the example with a saved compatible Actions log and add `--issue 17` to inspect one Issue. Use `ops doctor` for a nonzero exit on unresolved results. The CLI sends no requests. To preview installing the optional Skill, run `node bin/agent-engineering-suite.mjs init custom ops`.

For single-Issue deployments, `ops plan deploy production v1.2.3` drafts the title. One owner request starts automatic checks and handoff. Use `ops production job.log --issue 42` to check release-check, preflight and handoff in sequence. A missing handoff returns a nonzero exit even if both checks succeeded. Verify the live version, digest, roles, lease and ingress separately. Suite reads saved files offline and never submits an Issue.



## Install a Codex plugin

The pinned remote Git route below was verified on Linux with Codex CLI **0.163.0**. This is an observed version, not a universal or minimum-version guarantee.

```sh
codex plugin marketplace add https://github.com/hpoenixf/agent-engineering-suite.git --ref 3b515de2f30e25b1e0757243f3ce4d1be19b00b0
# Choose one module:
codex plugin add agent-engineering-suite-history@agent-engineering-suite
# OR the complete suite (do not install both):
codex plugin add agent-engineering-suite@agent-engineering-suite
```

[Single-module/full standalone Skill installation and local builds](docs/installation.md) · [Remote installation evidence](docs/verification/native-remote-install.json)

## Build and inspect

Use Node >=26.11.1 <27; no dependency installation is required.

```sh
node scripts/build.mjs
node scripts/validate.mjs
node --test tests/*.test.mjs
```

Generated output is under `dist/`. Do not edit it; source skills live under `skills/`. See [installation](docs/installation.md), [compatibility and validation limits](docs/compatibility.md), and [provenance](docs/provenance.md).

No automatic publishing, paid evaluation, destructive cleanup, account access or permission expansion. Structural evidence and score arithmetic do not prove product quality. Full private-plugin parity is not claimed; omitted private integrations and baselines are documented.
