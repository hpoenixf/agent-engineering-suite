# Install two project Skills without changing your account / 只在项目里装两个 Skill

Try Spec Flow to audit a task’s proof file, and History to find a previous decision. Both come from the same Suite package. Do not copy templates out of `dist/`, install the full suite, or change global host settings for this trial.

只试两个模块：Spec Flow 检查任务证据，History 查历史决定。用同一个 npm 包提供的源文件，不另维护宿主版副本、不安装全套、不改全局配置。

| Host / 宿主 | Choose a project directory / 选择项目级目录 | Later in an authorized host session / 已获授权的宿主会话中怎么验 |
| --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/skills) | `.claude/skills` | Open the project and invoke `/aes-spec-flow` or `/aes-history`. Follow the host's normal permissions. / 在目标项目打开会话，再手动调用其中一个 Skill。 |
| [Cursor editor](https://cursor.com/changelog/2-4) / [Agents Window](https://docs.grok.com/build/agents-window/skills) | `.cursor/skills` | From that workspace’s Agent chat, select the Skill by name in the slash menu if listed. The current docs give different directories for the terminal UI; this does not attest to terminal or Cloud Agent discovery. / 仅核对编辑器的项目路径，不将终端或云端当成同一宿主。 |

Use one directory per trial. A project that already loads these Skills through another directory or a plugin should inspect its existing files first instead of installing duplicates. Permissions to use a Skill or run commands remain under each host's controls. None of the setup below starts a host or uses a model account.

## Preview and install / 预览，再安装

Use a disposable project, or review the existing dependencies before adding the pinned package. Node 22.x, 24.x or 26.11.1–26.x, with its bundled npm:

```sh
npm install --save-dev --save-exact --ignore-scripts @fundlix/suite@0.4.0
cli=./node_modules/.bin/agent-engineering-suite
target=.claude/skills     # or .cursor/skills; pick one
"$cli" init custom spec-flow,history --target "$target" --dry-run
# Only after checking the destination and the two selected modules:
"$cli" init custom spec-flow,history --target "$target" --apply
"$cli" doctor --require spec-flow,history --target "$target" --json
```

`doctor` reporting `ok: true` means the project files agree with the package and its local receipt. It does not tell you whether Claude Code or Cursor loaded or used them. You can repeat the same install for unchanged managed files; do not overwrite a managed file to get the check to pass.

`doctor` 为真只说明文件和回执通过本地检查，不代表宿主已发现或用过 Skill。第二次安装应保留已有同版本文件；有本地编辑时，不要覆盖它来凑检查通过。

## Two local checks / 两条本地验收

1. **Evidence / 证据。** Use the [same fictional task](portability-check.md) in both projects. Run `"$cli" evidence lint --change link-check --stage apply`; temporarily move `check.txt` aside and run it again. Expected: exit 0 with semantic quality still `unverified`, then exit 1 naming task 1.1. Restore the file afterward. / 证据在时通过，暂移证据后应指出任务 1.1；不判断实际工作质量。
2. **History / 历史。** In the scratch project, use `"$cli" history init` to create the starter tree. Put a fictional decision in `docs/history/time/2026-01-01-example.md`. Search with `"$cli" history search --query 'Keep the data export read-only'` after writing that exact sentence. Expect `total: 1`; search for a string not in the files and expect `total: 0`. / 一条命中、一条未命中；无结果不是报错。

For later native acceptance ask the host to perform these same **read-only** checks using the selected Skill, without editing files. Record host version, whether the Skill was listed and invoked, exact commands seen, result and limits. A local terminal check alone does not count as native discovery or invocation.

## Preview removal / 先预览移除

```sh
"$cli" remove spec-flow,history --target "$target" --dry-run
# Only after reviewing the plan:
"$cli" remove spec-flow,history --target "$target" --apply
```

The installer refuses to remove a locally edited Skill. Review and preserve the edit rather than deleting the receipt or forcing replacement. Your project evidence and history are not managed Skill files and remain in the project. / 有本地修改就拒绝移除；请保存修改，不要删回执强拆。证据和历史文档留在项目中。

## Verified so far / 已核验范围

With public Suite 0.4.0 on Linux x86-64 and Node 24.24.0, two empty project directories passed: preview left both destinations absent, apply wrote the two exact packaged Skill trees, a second apply left both unchanged, `doctor` passed, the local evidence and History controls matched, and removal refused an edited copy before succeeding on an unmodified copy. Project history remained. Neither native host was installed or run for this check. Discovery, in-host invocation, supported host versions and model behavior are still unverified.

本轮只验证两个项目目录及本机工具链。未安装或启动 Claude Code/Cursor，未登录、未调用模型；宿主发现、实际调用、适配版本和模型行为仍待真测。
