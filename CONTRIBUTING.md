# Contributing · 给人和 AI 的小任务入口

[Roadmap / 路线图](ROADMAP.md) · [First issues / 新人任务](https://github.com/hpoenixf/agent-engineering-suite/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22) · [Handoff / 交接单](docs/handoff.md)

For an open, unassigned `good first issue`, reply with just `claim`. Start when Assignees shows your username; you can hold one open starter in this repository. Check the assignee, latest comments and related PRs. Comment with your base revision and intended paths. If a path overlaps, coordinate with the current writer before editing it. When handing back work, record the last revision, remaining checks and paths you are releasing. Other tasks still require coordination with maintainers.

在未分配、开放的 `good first issue` 下单独回复 `claim`；Assignees 显示你的用户名后即可开始。每人在本仓同时只能认领一个新人任务。先看负责人、最新评论和相关 PR，再留言写明基线版本与计划修改的文件。遇到重叠，先协调共享文件，其他部分可以继续。退出时写明最后版本、待复核项和释放的范围。其他任务仍需与维护者协调。

Choose **one** module in the [module table](README.md#modules). Read its `skills/aes-<module>/SKILL.md` and the linked source guide before editing. The source of truth is `skills/`; do not hand-edit `dist/`. The optional workflow router is not a prerequisite.

**Example: improve a spec-flow diagnostic.** From the checkout, run `node bin/agent-engineering-suite.mjs demo` to see a passing fictional case. Copy the sample to your own scratch directory, then run the existing linter before and after omitting its referenced `check.txt`. The positive case must yield `issues: []`; the missing-artifact case must exit 1 and identify **task 1.1**. The command `npm run test:preview` exercises both from an installed tarball. Do not use real run logs or API keys.

Keep changes within the chosen module; when you change canonical skill source, run `npm run build` to regenerate its tracked bundles. Run `npm run validate` and `npm test`; if the npm surface changed, also run `npm run test:preview`. To rebuild a changed local preview, move an older tarball aside first.

**PR / AI handoff:** identify the module and linked issue if available, describe the user-visible change, and paste the exact command, expected versus observed positive and negative result, and what you did **not** test. Keep fixtures fictional and small. A structural pass is not a semantic judgment, a model call, or permission to publish.

**中文速记：** 从模块表选一项 → 读该模块契约 → 跑相同示例 → 一次只改一个范围 → 给出通过例和失败例 → 在 PR 写清命令、结果和未验证的边界。修改 `skills/` 后再构建，不要手改插件产物。欢迎 AI 辅助；验收看可复现结果，不看提交速度。
