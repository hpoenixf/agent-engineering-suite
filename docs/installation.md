# Installation

Published source includes generated packages. Rebuild after source changes with `node scripts/build.mjs`. Each `dist/standalone/<module>` contains only that skill; `dist/standalone/all` contains the suite. Each `dist/plugins/<module>` is one plugin; `dist/plugins/all` is the suite plugin. These are generated from identical source bytes.

## Choose project Skills / 按需安装

For a project-scoped trial in Claude Code or Cursor, see [install two Skills without changing accounts or global settings](project-skill-hosts.md). / 在 Claude Code 或 Cursor 项目中快速试两个 Skill，可先走这份仅本地验证的[接入指南](project-skill-hosts.md)。

From the project that will use the Skills, run `npx @fundlix/suite init` with the [npm CLI](npm-preview.md), or run the checkout's `bin/agent-engineering-suite.mjs` with Node. The current directory determines the project. Selecting **starter** installs `spec-flow` alone. For **custom**, enter numbers or names from the menu, separated by commas. **Full** selects the entire [catalog](../catalog.json). Review the directory and list before confirming. Enter cancels at the confirmation prompt.

在目标项目中运行 `npx @fundlix/suite init`。第一步直接回车选入门，最后一步直接回车取消。自选时可输入 `2,5` 或 `history,code-review`。下面的命令可以分次执行，已安装的模块会保留，选少了也不会删除其他模块。

```sh
npx @fundlix/suite init --help
npx @fundlix/suite init starter --apply
npx @fundlix/suite init custom history,code-review --apply
npx @fundlix/suite init full --apply
```

The destination defaults to `.agents/skills`. Use `--target <skill-directory>` to choose a different directory. If standard input or the prompt stream is not a terminal, bare `init` previews starter. Explicit selections preview unless you add `--apply`. Use `--dry-run` to suppress prompts. In JSON, `modules` lists the work to do or just completed, `unchanged` lists selected Skills already present, and `dryRun` distinguishes plans from applied changes.

To update or remove managed Skills, name the exact module IDs. Both commands preview by default. Add `--apply` after checking the plan. The installer checks the whole selection before writing. Unmanaged directories, local edits or known plugin collisions stop installation. If a previous version is present, review an explicit update before expanding. Preserve the local `.agent-engineering-suite.json` receipt.

```sh
npx @fundlix/suite update history
npx @fundlix/suite remove history,code-review
```

如需更新或卸载，先看预览，再追加 `--apply`。请保留安装回执。遇到自行修改的 Skill、同名目录或插件冲突时，先核对现有内容。npm 卸载 CLI 不会删除项目里已复制的 Skill。

Use [doctor and History](project-checks.md) to inspect an existing project, upgrade a selected Skill or check a pull request in CI. 用 `doctor` 检查已安装模块，用 `history search` 定位历史决定。

## Standalone from source

Choose an explicit module and target Skill directory. Omitting `--module` is rejected to avoid an accidental full installation. The command below is a dry run and makes no changes:

```sh
node scripts/install-skills.mjs --module history --target /path/to/project/.agents/skills
```

Use `--module all` for the suite. Add `--apply` only after reviewing the plan. A target already containing a selected skill is never overwritten by `install`. `--action update` and `--action remove` require this installer's receipt and reject user-modified files. They also default to dry run. Unknown files are preserved. Do not edit the receipt.

The installer conservatively rejects known plugin-cache overlaps; supply `--plugin-cache /custom/cache` when the host uses a nondefault cache. It cannot prove the state of a remote host or unknown cache. Home and ancestor `.agents/skills` scopes are checked automatically; pass repeated `--other-skill-root` options for additional discovery directories. Resolve unknown remote/custom scope overlaps before installation.

## Codex plugin

The repository root includes `.agents/plugins/marketplace.json`, pointing to checked-in generated `dist/plugins/*` packages. The build also includes an independently usable marketplace inside `dist/`. The following remote Git route was tested on Linux with Codex CLI **0.163.0**, pinned to `3b515de2f30e25b1e0757243f3ce4d1be19b00b0`. That version is observed, not a minimum-version or universal compatibility promise:

```sh
codex plugin marketplace add https://github.com/hpoenixf/agent-engineering-suite.git --ref 3b515de2f30e25b1e0757243f3ce4d1be19b00b0
# Choose one module:
codex plugin add agent-engineering-suite-history@agent-engineering-suite
# OR the complete suite (do not install both):
codex plugin add agent-engineering-suite@agent-engineering-suite
```

The native clone HEAD matched that exact revision. Both the history-only and full plugin were separately installed, listed, byte-compared with the checkout and canonical build, then removed. See the [sanitized receipt](verification/native-remote-install.json). This does not claim public Plugins Directory approval or successful model execution.

Alternatively, build/inspect a local checkout and add its marketplace root:

```sh
codex plugin marketplace add /absolute/path/to/agent-engineering-suite
codex plugin add agent-engineering-suite-history@agent-engineering-suite
# OR the complete suite (not both):
codex plugin add agent-engineering-suite@agent-engineering-suite
```

Use Codex's own plugin remove before replacing overlapping plugin forms; never manually edit/delete its cache. Preserve local edits before changing installations. CLI availability varies; consult `codex plugin --help` and the host's Plugins Directory. No install is implied by building a ZIP or passing our validator.

The generated `dist/` packages are intentionally versioned for Git marketplace distribution; do not hand-edit them. The builder protects changed output and regenerates deterministic artifacts from source skills. Both the local root route and the pinned remote Git route above are verified. A later revision needs its own qualification; this receipt does not automatically cover future commits. Public directory submission is separate and not automatic.

## Local integrity boundary

Install receipts are trusted local bookkeeping, not credentials or an authorization mechanism. Use one writer per target; adversarial concurrent filesystem mutation is outside this installer's guarantees. Symlinks, hardlinked managed files, unexpected files/directories and edited receipts/content are rejected before mutation where detectable. New installations stage all selected files and the new receipt before adding Skills to the target. An existing target stages internally, so only the target needs to be writable and all final renames stay on its filesystem. A new target stages in its parent and remains absent if preparation fails. If copying or committing fails, the installer tries to remove only newly placed, unchanged Skills and keeps the earlier receipt. If it reports preserved paths, or the process was killed or the filesystem stopped responding, run `doctor --json` first. Do not delete an unmanaged Skill to unblock a retry: save and inspect it before deciding whether to move it. A clean retry with `init … --apply` retains previously managed Skills. Updates and removals do not use staging, and this is not a filesystem-wide atomic transaction.

首次安装先暂存所选文件和新回执。写入中途失败时，只尝试撤回本次新增且仍然原样的 Skill，旧回执保持不变。看到保留目录、进程被强制中断或文件系统不可用时，先运行 `doctor --json`，保留并核对显示未托管的目录；不要为重试直接删除。确认状态后再运行 `init … --apply`，之前已托管的 Skill 会保留。更新、卸载不在这次暂存保护范围内，也不保证文件系统全局原子性。
