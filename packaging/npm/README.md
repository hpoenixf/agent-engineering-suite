# Agent Engineering Suite · Agent 工程工具箱

Run a check or add a few Skills to one project. Requires Node 22.x, 24.x or 26.11.1–26.x. No runtime npm dependencies, install hooks, API keys or model calls.

在项目根目录运行。只想体验用 `demo`，想选模块用 `init`。安装 npm 包本身不会启用 Skill。

```sh
agent-engineering-suite demo
agent-engineering-suite init
```

In a terminal, choose a mode, review the target and confirm with **y**. Press Enter at the final prompt to cancel. For scripts, choose one line below. Omit `--apply` for a preview.

```sh
# 入门 · One Skill for task evidence
agent-engineering-suite init starter --apply
# 自选 · Only these two, no prerequisites
agent-engineering-suite init custom history,code-review --apply
# 完整 · All nine
agent-engineering-suite init full --apply
```

The CLI includes offline templates for all nine Skills. Only selected Skills are copied to `.agents/skills` in the current project. Existing, unchanged Skills are kept. Start small and add more later. No changes to user settings or plugin caches.

自选支持 `spec-flow`、`history`、`architecture`、`grilling`、`code-review`、`docs-maintenance`、`maturity`、`roadmap`、`workflow`。可按编号选择，也可在命令中列出名称。重复运行会保留已安装项，遇到手工修改或同名插件会先停下。完整安装包含可选的 Python 3 计算脚本，不会安装 Python。

```sh
agent-engineering-suite init --help
agent-engineering-suite update history
agent-engineering-suite remove history
agent-engineering-suite evidence lint --change my-change --stage apply
```

Update and remove also preview until you add `--apply`. The demo and linter check structural evidence only. A missing artifact causes exit 1. Use `--help` for the offline work, release, incident and recovery checks.

[Source and installation](https://github.com/hpoenixf/agent-engineering-suite) · [Evidence format](https://github.com/hpoenixf/agent-engineering-suite/blob/main/skills/aes-spec-flow/toolkit/docs/evidence-format.md) · MIT with included notices.
