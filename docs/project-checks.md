# Check an existing project · 检查现有项目

A teammate clones a project that uses Spec Flow and History. Which Skills arrived intact? Which decision explains the last change? Run these commands at the project root with Node 22.x, 24.x or 26.11.1–26.x.

接手项目时，先检查项目里已有的模块，再查当初的决定。只用 CLI 的项目无需安装任何 Skill。下例中的命令从 `@fundlix/suite@0.2.0` 开始提供。新项目用 `--save-exact` 固定安装时的公开版本；已有项目沿用自己的锁文件。

## 1. Inspect without writing / 先检查，不改文件

```sh
npx @fundlix/suite doctor
npx @fundlix/suite doctor --require spec-flow,history --json
```

A clean CLI-only project passes the first command. The second exits 1 if either required Skill is absent. Both commands check all installed project Skills against the local receipt and shipped files. Use the same `--target`, `--plugin-cache` and `--other-skill-root` settings as [installation](installation.md). A detected cache overlap can be stale. The CLI cannot establish whether the host has loaded a Skill.

第一条允许项目不装 Skill，第二条要求两个指定模块都可用。JSON 中 `ok` 是整个检查的结果，`modules` 列出每个模块的状态。回执损坏等整体错误会给出 `error`。仅检查本地文件和已知冲突，宿主是否加载、模型是否正确使用仍需单独验证。

| Status | Interpretation / 含义 | Next step / 下一步 |
|---|---|---|
| `installed` | Local files match the receipt and this CLI's templates / 内容一致 | Keep / 保留 |
| `not-installed` | Optional and absent / 未选装 | No action / 无需处理 |
| `missing` | Required or recorded, directory absent / 目录缺失 | Preview `init custom <id>` / 预览补装 |
| `outdated` | Matches the receipt, differs from the bundled template / 旧版内容未被改动 | Preview `update <id>` / 预览更新 |
| `modified` | Local edits, extra files or partial deletion / 本地内容有变化 | Inspect the diff and preserve edits / 先保留改动 |
| `unmanaged` | Existing Skill lacks a matching receipt / 目录归属未知 | Check its source / 核对来源 |
| `conflict` | Another discovery location or a plugin cache overlaps / 发现同名模块 | Choose one installation route / 核对宿主和安装位置 |
| `unsafe` | A link or read error prevents inspection / 链接或读错误 | Inspect the path before retrying / 检查路径 |

Only `installed` and `not-installed` pass. A version change alone does not force a reinstall. Upgrading a project with unchanged 0.1.0 Spec Flow and History keeps Spec Flow and reports History as `outdated` because History gained search. Check with the new CLI before applying.

从 0.1.0 升级时，先升级 npm 依赖或直接指定下列版本。没有安装 History 的项目可以跳过这组更新命令。已修改过的文件需要先自行核对，安装器会拒绝覆盖。

```sh
npx @fundlix/suite@0.2.0 update history
npx @fundlix/suite@0.2.0 update history --apply
npx @fundlix/suite@0.2.0 doctor
```

## 2. Find the decision / 查找研发决定

```sh
npx @fundlix/suite history init
npx @fundlix/suite history search --query "retry"
npx @fundlix/suite history validate
```

`history init` creates missing starter pages under `docs/history` and preserves existing files. A new tree has no project-specific decisions yet. Search is a read-only, case-insensitive literal match on Markdown lines. It reports `total`, up to 20 `matches` with project-relative paths, 1-based line numbers and short excerpts, and `truncated`. No match is a valid result. Use `--history-dir <relative-path>` for another history tree in the same project.

`history init` 只补缺少的初始页面。可在 `docs/history/time/` 中记录一条真实决定，再按其中的词搜索。结果按文件和行号排序。候选记录保存在 `.work/history-candidates`，搜索不会将候选 JSONL 当作历史页面。搜索会输出匹配内容，请在分享日志前检查是否需要脱敏。`validate` 核对基础文件和本地链接。用 `history --help` 查看候选记录、快照、手工内容保护等命令。

## 3. Check in CI / 接入持续集成

For a Node project that stores its selected Skills and receipt in Git, pin the CLI and run the following setup once. The example chooses two Skills. A starter project can choose only `spec-flow`.

一次性配置如下。将依赖清单、锁文件、选中的 Skill 和 `.agents/skills/.agent-engineering-suite.json` 一起纳入版本管理。若团队不共享 Skill 文件，请在临时工作区里安装所需模块再检查，避免把检查失败误当成安装步骤。

```sh
npm install --save-dev --save-exact @fundlix/suite
npx agent-engineering-suite init custom spec-flow,history --apply
```

Add a script to the project's existing `package.json`.

```json
{
  "scripts": {
    "check:skills": "agent-engineering-suite doctor --require spec-flow,history --json"
  }
}
```

Run in a fresh checkout after selecting a supported Node version.

```sh
npm ci
npm run check:skills
```

A maintainer replay on Linux (Node 24.24.0, public npm package 0.4.0) returned exit 1 when the required Skills were absent, then exit 0 after installing exactly those two modules. History initialized and validated without installing any other module. This is local verification, not external adoption.

维护者在 Linux、Node 24.24.0 和公开的 npm 0.4.0 包上复跑：两个必选模块缺失时退出码为 1，补装指定模块后为 0；决策历史初始化和校验也通过。此结果仅为本地复跑，不代表外部用户已采用。

This uses the locked local CLI. If someone edits a managed file or deletes a required Skill, CI exits 1. It never repairs the checkout automatically. Projects tracking engineering history can add `agent-engineering-suite history validate` as a separate check.
