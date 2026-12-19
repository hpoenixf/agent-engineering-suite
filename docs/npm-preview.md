# Try the local npm package · 本地 npm 试用

The root project and this preview both keep `private: true`. The preview is a local tarball of the **spec-flow evidence CLI**, not a registry release, marketplace installer or aggregate of all nine modules. Use Node **22.x, 24.x or 26.11.1–26.x** with the npm bundled in your Node distribution. Use the latest maintained patch in your chosen branch; minimum versions are tested for compatibility, not recommended for day-to-day use. No runtime dependencies or install hooks.

在克隆仓库后，运行下面的命令。它会新建试用目录，离线安装**本地包**，不会使用 `npx` 去公共仓库查找同名软件。下面是 POSIX shell 写法；实测平台为 Linux。

```sh
# From the repository root:
npm run pack:preview
artifact="$PWD/.npm-preview/agent-engineering-suite-0.1.0-preview.1.tgz"
trial=$(mktemp -d "$PWD/.npm-preview/try.XXXXXX")
cd "$trial"
printf '%s\n' '{"private":true}' > package.json
npm install --offline --no-audit --no-fund --ignore-scripts --no-save --engine-strict "$artifact"
./node_modules/.bin/agent-engineering-suite demo
./node_modules/.bin/agent-engineering-suite evidence --help
```

Look for `"issues": []`, `"structuralOnly": true`, and `"semanticQuality": "unverified"`. For your own local change, run `evidence lint --change <name> --stage apply` from your project root. Use [the evidence format](../skills/aes-spec-flow/toolkit/docs/evidence-format.md) to connect a task, its observation and its artifact. The demo and lint are read-only; `evidence verify` without `--check` is an explicit write command.

**What is inside?** The packer stages exact file names: a CLI entry, the original spec-evidence CLI and engine, fictional task files, MIT licenses, upstream notice, a short README, and a private manifest. It compares the actual [npm pack](https://docs.npmjs.com/cli/v11/commands/npm-pack/) file list against its allowlist. It excludes the other eight modules, Git metadata, plugin outputs, CI, local configs, credentials and the historical bundles, and does not run install/publish hooks. See npm's [manifest file, bin, and private semantics](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/).

**Linux x64 compatibility.** The same tarball was installed with strict engine checks under Node 22.0.0/22.23.2, 24.0.0/24.24.0 and 26.11.1/26.15.1. The npm-created executable passed the demo and returned exit 1 for a missing artifact on each version. This does not cover macOS, Windows or the full Suite build.

**Repeat the checks.** Back in the original checkout, run `npm run test:preview`. It creates a fresh consumer and an empty npm cache, installs only the tarball offline, runs the example, then removes the example's artifact from a *temporary copy*. The same linter must now exit 1 and report the task missing its CHECK evidence. Repacking unchanged inputs is safe; if a different tarball already exists at the same name, move the previous one before rerunning.

**边界：** 安装成功只证明这个本地 npm 入口可用，不代表所有 Skills 都已打包，也不代表公共 npm 已上架、真实模型验收通过或正式发布。主仓库和预览包都保留防误发标记。Node 22/24 的验证只覆盖这个入口，原有全套构建及插件工具链不变，见[安装指南](installation.md)。
