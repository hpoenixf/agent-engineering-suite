# Agent Engineering Suite · Roadmap / 研发路线图

[Discussion and tasks / 任务看板](https://github.com/hpoenixf/agent-engineering-suite/issues/3) · [Handoff exercise / 交接练习](docs/handoff.md) · [Contribute / 参与](CONTRIBUTING.md)

**Can a second developer continue the work without the first session's chat log?** Start with one local check, identify the active writer, then reconstruct the decision from the artifacts. Each module must still work independently.

**换一个人或 Agent，不看上一段聊天，能否接着做？** 先让新人独立跑通一次检查，再让接手者知道哪里有人在改、失败发生在哪一版、还需要谁来判断。三个目标可以分别验证。

## Starting point / 起始基线

Observed 2026-12-19 UTC at [3641b11](https://github.com/hpoenixf/agent-engineering-suite/tree/3641b11264356ae8609b6a8432611e485806a20b). Nine modules are available as [Skills and plugins](docs/installation.md). The [npm preview](docs/npm-preview.md) is a local Spec Flow tarball. The [existing handoff template](skills/aes-workflow/references/handoff.md) records decisions manually.

现有九个模块可以单独选择。npm 预览只打包 Spec Flow，交接依靠人填写。以下状态记录本次观察，负责人列表示负责验收的角色，具体认领以关联 PR 和 Issue 为准。

## Now / 当前优先

| ID · scope / 范围 | State · review owner / 验收角色 | Dependency and next step / 依赖与下一步 |
|---|---|---|
| [BL-101 · Local installation / 本地安装](https://github.com/hpoenixf/agent-engineering-suite/pull/2) | verified · package maintainer / 打包维护者 | The local preview passed the six-version matrix in #2. 六个 Node 版本通过本地包安装检查，完整构建保留原环境要求。 |
| [BL-102 · Shared files / 多人写入](https://github.com/hpoenixf/agent-engineering-suite/issues/4) | verified · workflow maintainer / 工作流维护者 | Review [the scope comparison](https://github.com/hpoenixf/agent-engineering-suite/pull/24) alongside the [exercise](docs/handoff.md). 源码 CLI 已提供 work 命令，仍需人工确认认领是否有效。 |
| [BL-103 · Reviewed retry / 失败后复核](https://github.com/hpoenixf/agent-engineering-suite/issues/5) | verified · Spec Flow and History maintainers / 证据与历史维护者 | Review the [retained retry evidence](https://github.com/hpoenixf/agent-engineering-suite/pull/26). 核对两次失败与重试后的复核决定。 |

BL-102 and BL-103 can start independently of BL-101 and of each other. 两个案例互不阻塞，也不用等 npm 发布。

### What would count as done? / 怎么验收？

- **BL-101** — In a clean directory, install the same local tarball on every claimed Node line. The installed command must find the intact example and identify task 1.1 when its artifact is missing. Record versions, archive digest, exit codes and limits. 同包跨版本复核，记录正反例和适用范围。
- **BL-102** — Two writers declare the same base and overlapping files. Identify the shared path and the work that can continue. Disjoint scopes and missing information must yield different recommendations. No automatic claims or locks. 能区分重叠、互不重叠、信息不足三种情况，明确哪部分可以继续。
- **BL-103** — A reviewer can find the failed attempt, the new revision, the replacement artifact and a separate decision. Presenting the old artifact must leave the new change awaiting review. 旧证据留档，不能拿它验收新版本。复核人应能追溯决定和理由。

## Delivery and operations / 交付与运维

These are planning targets. BL-104 through BL-108 have offline examples on main. BL-109 through BL-111 remain candidates. Its linked issue carries the acceptance criteria, example and review owner. The first stops are local packaging (v0.1, BL-101), handoff (v0.2, BL-102) and evidence review (v0.3, BL-103). Public distribution requires a separate release decision.

版本号用于讨论先后顺序。BL-104 至 BL-108 的离线示例已进入主分支，BL-109 至 BL-111 仍为候选，点开可查看验收标准、案例和负责角色。本地打包、协作和复核依次对应 v0.1、v0.2、v0.3。发版仍需单独确认。

| Target / 目标 | Priority | Scope / 范围 | First observation / 从哪里开始 |
|---|---|---|---|
| v0.3 | P0 | [BL-104 · Release evidence / 发布依据](https://github.com/hpoenixf/agent-engineering-suite/issues/10) | Reconcile candidate and artifact. 识别用错版本的预发记录。 |
| v0.4 | P0 | [BL-105 · Runtime inventory / 运行版本](https://github.com/hpoenixf/agent-engineering-suite/issues/11) | Compare each service against BL-104. 单独核对 Web、Worker、定时服务。 |
| v0.5 | P1 | [BL-106 · Incident triage / 故障跟进](https://github.com/hpoenixf/agent-engineering-suite/issues/12) | Link a failed job to its fix and recheck. 修复上线后仍要复核原问题。 |
| v0.5 | P1 | [BL-107 · Recovery / 恢复判断](https://github.com/hpoenixf/agent-engineering-suite/issues/13) | Separate reading a report from retrying delivery. 结果未知时先查投递记录。 |
| v0.5 | P1 | [BL-108 · Contributor coordination / 社区协作](https://github.com/hpoenixf/agent-engineering-suite/issues/14) | Reconcile claims and active PRs. 识别未分配但已有人接手的事项。 |
| Later | P2 | [BL-109 · Engineering review / 研发复盘](https://github.com/hpoenixf/agent-engineering-suite/issues/15) | Explain one delay from recorded events. 用实际记录区分等待与返工。 |
| v1.0 | P1 | [BL-110 · Portability / 可复用性](https://github.com/hpoenixf/agent-engineering-suite/issues/16) | Document adoption by two projects outside Fundlix. 记录两个外部项目的使用限制和改进。 |
| Research / 研究 | P1 | [BL-111 · Experiment handoff / 实验交接](https://github.com/hpoenixf/agent-engineering-suite/issues/50) | Candidate. Check a synthetic paired experiment for reproducibility without running its commands. 先核对输入、环境和变量，缺少独立复核时保留待验证状态。 |

<a id="checkout-examples"></a>

## Try the merged examples / 试用主分支示例

Run these sample paths from a checkout on Node 26.11.1–26.x. The [npm CLI](docs/npm-preview.md) accepts the same commands with your own input files. 在源码目录运行下列示例。npm 版可读取自己的本地文件，按需安装 Skill。

```sh
node bin/agent-engineering-suite.mjs --help
node bin/agent-engineering-suite.mjs release examples/release-evidence/fundlix-1.4.4.json
node bin/agent-engineering-suite.mjs incident examples/ops/window.json
node bin/agent-engineering-suite.mjs recovery examples/ops/restart.json
```

- [Two writers, one shared file](examples/work-overlap/README.md) · Compare declared scopes, then change one base revision. 基线不一致时应保留未知。
- [One score, two candidates](examples/release-evidence/README.md) · Compare the fictional rollout with the Fundlix 1.4.4 records. 两次公开评测得分相同，提交不同，无法由此判断线上版本。
- [Incidents and recovery](examples/ops/README.md) · Identify the outstanding job and check whether its saved result is readable. 报告可读不代表可以重发。
- [Contribution availability](examples/contribution-availability/README.md) · Check open PRs and comments even when no one is assigned. 未分配负责人时，仍需检查认领留言与已有 PR。
- [Replay public contribution decisions](examples/public-maintainer-replay/README.md) · See one case where file overlap was not a conflict. 公开回放区分需协调和同文件不冲突。
- [Experiment handoff candidate](examples/experiment-handoff/README.md) · Four offline checks of synthetic comparison packets; independent reader review is still pending. 合成对照材料复核练习，尚待独立读者复核，不等于评测或发布验收。
- [Time to first human review](examples/review-wait/README.md) · Thanks to Ankit Pandit for [#25](https://github.com/hpoenixf/agent-engineering-suite/pull/25), addressing [#23](https://github.com/hpoenixf/agent-engineering-suite/issues/23). 首次人工评审等待时间示例单独列出未评审与无效记录。

## Open contributions / 开放认领

[Browse available issues](https://github.com/hpoenixf/agent-engineering-suite/issues?q=is%3Aopen%20is%3Aissue%20label%3A%22good%20first%20issue%22) · [Pick a task by difficulty](https://github.com/hpoenixf/agent-engineering-suite/issues/3) · [How to claim](CONTRIBUTING.md)

Choose an explanation, a review exercise or an independent tool. Check comments and open PRs before editing. 三类任务均可独立完成。先查看留言和现有 PR，注明基线与拟改文件。核心接口由维护者协调，社区练习不阻塞发版。

## Updating this plan / 维护方式

This file records status. Use [the backlog workflow](skills/aes-roadmap/references/backlog-workflow.md) for changes. In the same PR, append the date, owner role, previous and new states, reason, revision and evidence. Record any blocker and the next independent action. Acceptance needs the agreed spec, implementation, verification and history entry. Retain old evidence on reopening.

此文件记录阶段，Issue 留讨论和认领。改状态时在同一 PR 追加日期、负责人、新旧状态、原因、版本和证据。受阻时写清还能做什么。验收时对齐规格、实现、验证结果和历史记录，不能按评分或合并状态自动关单。

| Date / 日期 | Owner / 角色 | Record / 记录 |
|---|---|---|
| 2026-12-19 | Suite maintainers / 维护者 | Initial observation at 3641b11. [#2](https://github.com/hpoenixf/agent-engineering-suite/pull/2) contains implementation and outstanding review. [#4](https://github.com/hpoenixf/agent-engineering-suite/issues/4) and [#5](https://github.com/hpoenixf/agent-engineering-suite/issues/5) propose independent exercises. 首次记录，尚未验收。 |
| 2026-12-19 | Workflow maintainer / 工作流维护者 | BL-102 candidate → evaluated → ready_for_proposal → spec_draft. [Scope and acceptance](https://github.com/hpoenixf/agent-engineering-suite/issues/4) limit the proposal to declared files at one revision. [Draft](https://github.com/hpoenixf/agent-engineering-suite/pull/24) records inputs and examples. 待评审，尚未验收。 |
| 2026-12-19 | Suite maintainers / 维护者 | Recorded BL-104–110 as candidates at the baseline above. See [#3](https://github.com/hpoenixf/agent-engineering-suite/issues/3) and the linked individual scopes. 交付、运维和跨项目验证进入候选池。 |
| 2026-12-19 | Workflow maintainer / 工作流维护者 | BL-102 spec_draft → implementing. [#24](https://github.com/hpoenixf/agent-engineering-suite/pull/24) at 810a776 passed three offline checks. Review of the declaration contract remains open. 三项离线检查通过，仍待评审。 |
| 2026-12-19 | Release and operations maintainers / 发布与运维维护者 | BL-103–105 candidate → evaluated → ready_for_proposal → spec_draft → implementing. The linked issues scope the checks. [#26](https://github.com/hpoenixf/agent-engineering-suite/pull/26) at 4e6481b provides a shared input contract and nine offline checks. Review and acceptance remain open. 共用一份记录，未验证线上状态。 |
| 2026-12-19 | Operations maintainer / 运维维护者 | BL-106–107 candidate → evaluated → ready_for_proposal → spec_draft → implementing. [#27](https://github.com/hpoenixf/agent-engineering-suite/pull/27) at d09fef1 covers scoped incident snapshots and recovery checks. Review remains open. 离线演练通过，未连接生产。 |
| 2026-12-19 | Community maintainer / 社区维护者 | BL-108 candidate → evaluated → ready_for_proposal → spec_draft → implementing. [#28](https://github.com/hpoenixf/agent-engineering-suite/pull/28) at 5064c42 covers explicit claims, PRs and handbacks. Seven offline checks passed. 仅核对人工标注的快照，不自动认领。 |
| 2026-12-19 | Suite maintainers / 维护者 | BL-101–108 implementing → verified for the offline scope at [784b8bf](https://github.com/hpoenixf/agent-engineering-suite/commit/784b8bf113c28a371dec50f755662b22000b8360). 49 checks, 9-module validation and a local installation passed on Node 26.15.1. No live environment or external adoption verified. 离线范围已核对，保留正式验收与跨项目验证。 |
| 2026-12-22 | Suite maintainers / 维护者 | BL-111 untracked → candidate. [#50](https://github.com/hpoenixf/agent-engineering-suite/issues/50) tracks missing independent reproduction evidence. Next, compare two offline packets with existing handoff checks. 基线文件 5360d1fb，先查现有交接流程能否发现输入漂移，尚无独立复核。 |
