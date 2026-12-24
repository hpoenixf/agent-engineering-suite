# Two issues, one file / 两张工单，同一个文件

[Roadmap](../ROADMAP.md) · [Workflow template / 原始模板](../skills/aes-workflow/references/handoff.md)

**Fictional exercise / 虚构练习** · Both sessions start at revision r1. The table describes intended edits. The repository has no automatic reservation system. 两个会话都从 r1 版开始。下表由人填写，分支不会自动锁定文件。

| Session / 会话 | Goal / 目标 | Declared writes / 计划修改 |
|---|---|---|
| A | Keep the original report date / 保留原报告日期 | `src/store.mts`, `tests/date.test.mts` |
| B | Export a report / 导出报告 | `src/store.mts`, `docs/export.md` |

**What can B do now? / B 现在可以做什么？**

B can draft the export example in `docs/export.md`. Ask A which date field will survive. Leave `src/store.mts` with A until the owner and base are confirmed. A quiet session is still an unknown. Even disjoint files can depend on the same contract.

B 可以先写导出示例，向 A 确认日期字段，暂缓修改共享文件。对方没回消息，不能推断已经放弃。即使文件没有重叠，两项工作仍可能依赖同一接口。

## After A changes the base / A 提交了新版本

A lands revision r2 with a renamed field. Check the new diff before resuming. Keep the earlier failure at revision r1, record a new observation against revision r2 and ask the reviewer whether the exported date is the original date. An artifact from r1 cannot answer that question for r2.

如果新版本改了字段名，接手时先看差异，保留旧版失败记录，再对新版补一条观察。复核人应确认导出的是报告原日期。旧文件还在，只能证明旧记录可查。

## Copy into a PR / 可复制到 PR 的交接单

```md
- Goal and exclusions / 目标与不做的事
- Issue, branch, exact base and current revision / 工单、分支、基线与当前版本
- Writer, paths and other active PRs / 负责人、写入范围与相关 PR
- Shared files or unknowns / 重叠文件或未知项
- Independent work and stop condition / 可继续工作与暂停条件
- Failed attempt, revision and artifact / 失败记录、版本和证据
- Retry, command, observation and artifact / 重试版本、命令、结果和证据
- Reviewer, decision, reason and remaining risk / 复核人、决定、原因和剩余风险
- Next owner and recovery point / 接手人和恢复点
```

Keep private logs local. Link sanitized evidence only. Use [#4](https://github.com/hpoenixf/fundlix-suite/issues/4) to discuss scope checks and [#5](https://github.com/hpoenixf/fundlix-suite/issues/5) for the retry record. 仅分享脱敏证据。以上是手工交接练习，不会修改任务状态。
