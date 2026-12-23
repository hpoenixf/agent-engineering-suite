# @fundlix/suite · npm 安装与试用

```sh
npx @fundlix/suite demo
npx @fundlix/suite init
```

Run from the project that will use the Skills. To pin the CLI, run `npm install -D --save-exact @fundlix/suite` and use `npx agent-engineering-suite init` with the locally installed command.

在项目目录运行。包名是 `@fundlix/suite`，安装后提供的命令名是 `agent-engineering-suite`。

Use Node **22.x, 24.x or 26.11.1–26.x** and its bundled npm. The CLI has no runtime dependencies or install hooks. The full repository build still uses Node 26.11.1–26.x. Only the optional maturity calculators need Python 3.

The 0.5.0 source candidate adds bundled `--example` inputs to the four JSON commands. When this candidate was prepared, the public registry still served 0.4.0. To test candidate-only changes before publication, use the local tarball below. See [0.5.0 release notes](releases/0.5.0.md).

0.5.0 候选源码新增四种随包示例，准备候选时 npm 公开版仍为 0.4.0。发版前可以通过下方本地 tarball 体验新版本，不将候选当作已公开版本。

## Try without a registry / 离线试用

Run these POSIX shell commands from the checkout. They create an empty project and use only the local tarball. A registry account is unnecessary.

在仓库中打包，切换到空项目，再打开选择菜单。安装 npm 包不会改动全局配置或启用 Skill。以下命令只使用本地文件。

```sh
npm run pack:preview
version=$(node -p "require('./package.json').version")
artifact="$PWD/.npm-preview/fundlix-suite-${version}-preview.1.tgz"
trial=$(mktemp -d "$PWD/.npm-preview/try.XXXXXX")
cd "$trial"
printf '%s\n' '{"private":true}' > package.json
npm install --offline --no-audit --no-fund --ignore-scripts --no-save --engine-strict "$artifact"
./node_modules/.bin/agent-engineering-suite demo
./node_modules/.bin/agent-engineering-suite work --example
./node_modules/.bin/agent-engineering-suite init
```

To open the menu directly from any existing project without adding a dependency, set `artifact` to an absolute path to the local tarball and run the following command.

在已有项目中，也可以直接用本地包打开菜单。把 `artifact` 设为包的绝对路径即可，项目无需添加 npm 依赖。

```sh
npx --offline --yes --package="$artifact" agent-engineering-suite init
```

## Choose one / 三种安装方式

| Mode / 模式 | In the terminal / 交互选择 | Script / 命令参数 |
|---|---|---|
| Starter / 入门 | 1 or Enter · 只装任务证据检查 | `init starter --apply` |
| Custom / 自选 | 2, then `history,code-review` or `2,5` · 只装所选模块 | `init custom history,code-review --apply` |
| Full / 完整 | 3 · 全部十个模块 | `init full --apply` |

Only selected Skills are written to the project's `.agents/skills`. Confirm the interactive plan with **y**. With explicit selections, omit `--apply` for a preview. Without a terminal, bare `init` previews starter. See [installation](installation.md) for adding, updating and removing Skills, other target directories and collision checks.

菜单最后按 **y** 写入，直接回车会取消。只想试一下可以先运行 `demo`。示例读到任务、观察记录和证据文件时输出 `"issues": []` 和 `"structuralOnly": true`，语义质量仍为 `"unverified"`。在自己的项目中可以运行 `evidence lint --change <name> --stage apply` 检查[证据格式](../skills/aes-spec-flow/toolkit/docs/evidence-format.md)。`evidence verify` 不带 `--check` 时会写入生成文件。

See [project checks](project-checks.md) for `doctor`, History commands and a CI example. 从 0.1.0 升级时可以先检查，再按需更新。

## What is downloaded / 包含内容

One offline package includes the CLI and one copy of the ten Skill templates. Download size is shared across modes. The selection controls the files installed into the project and visible to the host. The CLI also supports `work`, `release`, `incident` and `recovery` with your own local JSON files. Run any of those four commands with `--example` from the locally packed CLI to inspect its bundled fictional sample. Historical public records and the longer exercises remain in the [checkout](../ROADMAP.md#checkout-examples).

三种模式下载同一个小包，所选模块决定实际写入项目的内容。只保留一套离线模板，不携带重复的插件包、构建目录、主机配置或凭据。已安装同名 Codex 插件时请避免重复安装。

## Maintainer checks / 维护者验证

- `npm run test:preview` packs the private preview. `npm run test:release` exercises the separately staged release tarball. Both use a fresh directory, empty cache, offline installation and the npm-created command. The tests check the demo, a missing artifact, the four JSON commands, all three modes and the original bytes of every installed Skill.
- `npm run pack:release` creates `.npm-release/fundlix-suite-<version>.tgz` locally. Neither packaging command publishes anything. The root manifest and preview keep the npm private flag. The release manifest omits `private` only in the isolated staging directory.
- Packaging checks the canonical Skill files against the standalone inventory in `dist/build-receipt.json` and the final tarball against the explicit file list. Move old tarballs aside before repacking changed inputs under the same version.
- [Eight GitHub Actions jobs](https://github.com/hpoenixf/agent-engineering-suite/actions/runs/50494500156) at [f9820c3](https://github.com/hpoenixf/agent-engineering-suite/commit/f9820c3342d2fcdef8f940198d198c26ac766d49) passed the profile, preview and release-package tests. Linux covered Node 22.0.0, 22.23.2, 24.0.0, 24.24.0, 26.11.1 and 26.15.1. macOS and Windows covered Node 26.11.1. These tests install a locally packed archive on each runner. Public registry delivery and plugin host behavior require separate checks.
- The original Git tag `v0.1.0` predates the scoped npm distribution. The first npm build uses its own tag `npm-v0.1.0`.

[跨平台验证](https://github.com/hpoenixf/agent-engineering-suite/actions/runs/50494500156)的 8 个任务全部通过。每个环境都会从源代码打包，离线安装并执行三种模式的测试。npm 版源码请查看 `npm-v0.1.0` 标签。
