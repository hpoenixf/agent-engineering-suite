# Agent Engineering Suite · Agent 工程工具箱

This private local npm preview packages **one** module: the structural evidence CLI.
It does not install Skills or Codex plugins. Node 22.x, 24.x or 26.11.1–26.x; no runtime dependencies, network access, accounts or API keys needed for the demo.

本地安装后运行 `./node_modules/.bin/agent-engineering-suite demo`，核对已勾选任务、观察记录及引用的本地文件。示例为虚构数据，读入但不修改文件。成功输出中 `issues` 为空、`structuralOnly` 为 true、`semanticQuality` 为 `unverified`。这不评价答案好坏。

Run `agent-engineering-suite evidence --help` for the original commands. From the consuming project, `agent-engineering-suite evidence lint --change my-change --stage apply` reads a real change in `openspec/changes/my-change/`; it will report missing evidence. The `verify` subcommand writes a generated local view unless you pass `--check`.

[Source, standalone Skills, and plugins](https://github.com/hpoenixf/agent-engineering-suite) · [Evidence format](https://github.com/hpoenixf/agent-engineering-suite/blob/main/skills/aes-spec-flow/toolkit/docs/evidence-format.md). MIT; the bundled upstream evidence code and sample have their own included license and notice.
