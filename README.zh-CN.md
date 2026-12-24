# Fundlix Suite · 工程工具箱

[English](README.md) · [路线图](ROADMAP.md) · [两张工单，同一个文件](docs/handoff.md) · [参与贡献](CONTRIBUTING.md) · [完整介绍](https://hpoenixf.com/fundlix-article/articles/agent-engineering-suite) · [English introduction](https://hpoenixf.com/fundlix-article/en/articles/agent-engineering-suite)

**确认打勾的研发任务能找到对应证据，不把“文件存在”当成质量过关。**

原 Agent Engineering Suite。npm 包 `@fundlix/suite`、现有 CLI、Skill、插件标识和项目安装回执保持不变。

## 不用 Key，先验一条任务

在空目录运行。首次下载用 npm；示例不改项目文件，不用 Key、模型、数据库或插件。

```sh
npx --yes --ignore-scripts @fundlix/suite@0.5.1 demo
```

实际输出节选（合成任务）：

```text
"issues": [],
"structuralOnly": true,
"semanticQuality": "unverified"
```

<details>
<summary>Node 兼容范围和源码入口</summary>

公开 npm 包 0.5.1 支持 Node 22.x、24.x 或 26.11.1–26.x；源码构建按仓库的 Node 要求。已有源码可在仓库根目录运行 `node bin/agent-engineering-suite.mjs demo`，无需安装；未发布的源码可用[离线安装包](docs/npm-preview.md)。示例用现有 `spec-flow` 核对一个已打勾的合成任务、观察记录和证据文件，没有评判工作结果。

</details>

## 按需安装到项目

在项目根目录用 [@fundlix/suite](https://www.npmjs.com/package/@fundlix/suite) 打开交互菜单，无需全局安装。

```sh
npx @fundlix/suite init
```

只想试一下，运行 `npx @fundlix/suite demo`。团队可用 `npm install -D --save-exact @fundlix/suite` 固定版本，也可以用[离线安装包](docs/npm-preview.md)。

| 模式 | 适合的场景 | 直接安装命令（三选一） |
|---|---|---|
| 入门（默认） | 先用 `spec-flow` 检查任务证据 | `npx @fundlix/suite init starter --apply` |
| 自选 | 只要决策记录和代码审查，模块可以自由组合 | `npx @fundlix/suite init custom history,code-review --apply` |
| 完整 | 一次启用全部十个模块 | `npx @fundlix/suite init full --apply` |

安装 npm 包本身不会启用任何 Skill。交互菜单会列出目录和待装模块，最后按回车可以取消。表中的命令去掉 `--apply` 即可预览。只写当前项目的 `.agents/skills`，下次补装会保留已有模块。已通过 Codex 插件安装的同名模块请勿重复选择。

[安装、更新与移除](docs/installation.md) · [人和 AI 都可以从一次有正反例的小贡献开始](CONTRIBUTING.md)

[Fundlix](https://github.com/hpoenixf/fundlix/blob/main/README.zh-CN.md) 用来做研究，[Fundlix Data](https://github.com/hpoenixf/fundlix-data/blob/main/README.zh-CN.md) 查有来源和日期的数据，[Fundlix Eval](https://github.com/hpoenixf/fundlix-eval/blob/main/README.zh-CN.md) 评已保存的回答。工具箱只检查这次研发改动有没有对应的验收文件，不要求手动装齐另外三个包。

[试用源码版命令与社区示例](ROADMAP.md#checkout-examples)

## 装好后，怎么检查和接手项目？

```sh
npx @fundlix/suite doctor
npx @fundlix/suite history search --query "重试"
```

`doctor` 只读检查已安装的模块。可选模块没装也能通过。CI 可以加 `--require spec-flow,history --json` 明确要求。已有研发历史时，搜索会给出文件和行号。新项目先运行 `history init` 建立初始页面。[升级已有模块和接入 CI](docs/project-checks.md)

## 按问题选模块

| 你想弄清什么 | 从这里开始 |
|---|---|
| 需求里还有哪个决定会改变方案？ | [grilling](skills/aes-grilling/SKILL.md) |
| 谁维护接口，旧逻辑能否删除？ | [architecture](skills/aes-architecture/SKILL.md) |
| 已完成的任务能找到对应证据吗？ | [spec-flow](skills/aes-spec-flow/SKILL.md) |
| 代码规范和原需求分别满足了吗？ | [code-review](skills/aes-code-review/SKILL.md) |
| 当时为什么做这个取舍？ | [history](skills/aes-history/SKILL.md) |
| 哪份文档需要跟着源文件更新？ | [docs-maintenance](skills/aes-docs-maintenance/SKILL.md) |
| 哪些能力还缺少依据？ | [maturity](skills/aes-maturity/SKILL.md) |
| 谁负责下一步，验收还缺什么？ | [roadmap](skills/aes-roadmap/SKILL.md) |
| 换一个人接手，要留下什么？ | [workflow](skills/aes-workflow/SKILL.md) |
| 主机领取了吗，操作完成了吗？ | [ops](skills/aes-ops/SKILL.md) |

### 如何查主机领取和执行结果

在源码目录运行 `node bin/agent-engineering-suite.mjs ops status skills/aes-ops/example.json`。将示例换成含有 `Ops event` 的 Actions 日志，加上 `--issue 17` 可查看指定请求。`ops doctor` 遇到未完成或失败的操作会返回非零退出码。`ops plan` 只生成 Issue 标题。用 `node bin/agent-engineering-suite.mjs init custom ops` 预览安装范围。

支持单条 Issue 部署的仓库可用 `ops plan deploy production v1.2.3` 生成标题。所有者提交一次后，工作流自动预检和交接。用 `ops production job.log --issue 42` 核对同号的发布检查、生产预检和交接。缺少交接时，即使前两步都成功，命令仍返回非零退出码。最后核对主机回执中的实际版本、包摘要、双角色、单租约和入口。Suite 仅读取本地文件，不提交 Issue。



## 安装 Codex 插件

下面的 Git 标签对应已发布版本。完整插件包含十个 Skill（含运维模块 `ops`），也可单独安装一个模块。0.5.1 已在这个 Git 地址、Linux 与 Codex CLI 0.172.0-alpha.2 下完成实测，其他宿主或版本需单独复核。

```sh
codex plugin marketplace add https://github.com/hpoenixf/fundlix-suite.git --ref npm-v0.5.1
# 单模块：
codex plugin add agent-engineering-suite-history@agent-engineering-suite
# 或整套（二选一，不要重复安装）：
codex plugin add agent-engineering-suite@agent-engineering-suite
```

[单模块／整套独立 Skill 安装与本地构建](docs/installation.md) · [0.5.1 远端安装回执](docs/verification/native-remote-install-0.5.1.json) · [0.1.0 历史回执](docs/verification/native-remote-install.json)

另见[安装方式](docs/installation.md)、[兼容与验证边界](docs/compatibility.md)和[来源记录](docs/provenance.md)。Node 26.11.1 下运行 `node scripts/build.mjs`、`node scripts/validate.mjs` 与 `node --test tests/*.test.mjs`。无需安装 npm 运行依赖。

原 Spec/History 工具保留；成熟度默认通用量表，另提供通用改编的 24/28/16 维度离线计算器（新量表，不与历史评分比较），但不携带私人评分。Roadmap 独立安装，不凭评分自动完成任务。验收/发布/交接暂为明确边界的模板，不冒充自动化执行器。

不自动推送 main、不发起付费模型、不永久删除未知文件、不改变账号权限。包校验通过不等于原生安装通过，更不等于真实产品验收。
