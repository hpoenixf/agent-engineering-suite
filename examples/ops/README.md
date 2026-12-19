# What still needs attention? / 还有哪些工单没解决？

Run from a Suite checkout with Node 26.11.1–26.x. Both commands read one sanitized local JSON file. They never query a host, open the references in the JSON, close a ticket or trigger delivery.

在源码目录运行。样例为虚构数据，未接入生产环境。也可以用 [npm 版](../../docs/npm-preview.md) 的 `agent-engineering-suite` 代替 `node bin/agent-engineering-suite.mjs`，传入同样的本地文件路径。

```sh
node bin/agent-engineering-suite.mjs incident examples/ops/window.json
node bin/agent-engineering-suite.mjs recovery examples/ops/restart.json
node --test tests/operations.test.mjs
```

## Five days of failures / 五天失败工单

In [window.json](window.json), three failed attempts affect two production jobs. One job has a verified outcome. The other is awaiting deployment. One test job is excluded and one job has an unknown origin.

| ID | Evidence / 依据 | Result / 结论 |
| --- | --- | --- |
| report-41 | Two attempts, matching deployment and later recheck / 两次失败，已上线并复核 | verified |
| report-42 | Fix recorded, scheduler deployment explicitly pending / 已修复，定时服务尚未部署 | pending-deploy |
| report-43 | Unknown origin / 来源不明，单列 | unclassified |
| demo-1 | Explicit test / 明确为测试，排除 | excludedTests |

Use schemaVersion 1. Use whole-second UTC timestamps ending in Z. Each job has a unique id, origin, service and failures with distinct attemptId, at and source. Count failures in [from, until) and evaluate follow-up evidence through asOf. Include failures after the window up to asOf so an older pass cannot conceal a recurrence. Each job represents one issue on one affected service.

每个任务一行，尝试编号在任务内唯一。窗口含起点、不含终点。窗口后的失败不会增加统计数量，但会使更早的复核结论失效。未标明来源的工单另列。只应输入脱敏标识和证据引用。

- A null fix explicitly records that no fix exists. Omit it when unknown. A fix alone proves no deployment. 修复状态未知时省略 fix，确认尚未修复时填 null。
- Use a reviewed fix revision and artifact digest. For a deployment receipt use production, the affected service, its own ID, actual revision, SHA-256, observation time and source. State pending requires explicit pending evidence. Use observed only for a fresh matching process receipt. For a [release report](https://github.com/hpoenixf/agent-engineering-suite/pull/26), map observedAt to at and keep the original receipt identity. Never convert a stale or missing observation to a current deployment. 仅使用对应服务的有效回执，不能用 Web 的结果代替 Worker。
- A recheck identifies the job, deployment, revision, digest, result, time and source. It must follow the deployment observation and latest failure. Failed rechecks remain outstanding as reproduced. Missing reviews stay pending-recheck. A mismatch stays unknown. 复核须晚于最近失败和上线观察，且工单、部署、提交与制品一致。只有明确通过才进入 verified，仍需人工确认是否关单。

## Recovery after interruption / 中断后的恢复判断

[restart.json](restart.json) describes a readable saved report with an unknown delivery outcome. Reuse the saved result. Check delivery evidence before considering any resend.

Each available report, execution and delivery observation must name the same jobId and include at and source. Missing observations remain unknown. Use one consistent snapshot of the same job after recovery.

| Evidence / 已知事实 | Next check / 下一步 |
| --- | --- |
| readable result / 旧报告可读 | Reuse the stored result. 保留旧结果，避免重新生成。 |
| interrupted, missing result, checkpoint, not-sent / 有检查点且明确未发送 | Verify ownership and idempotency. 先核对接手权限和重复执行风险。 |
| unknown delivery / 投递结果未知 | Reconcile the outbox and provider receipt. 核对发件记录与服务商回执，暂停补发。 |

Inspect all stops. retryAuthorized is always false. Exit 0 means the report was produced. Invalid input exits 1. An operator still verifies the authenticity, freshness and completeness of every supplied record.

请逐项查看停止条件。命令成功只表示生成了报告，不能据此授权重试。参考 [Fundlix 定时报告回退案例](https://github.com/hpoenixf/fundlix/blob/c55ab4798396b3fd8a3c59ba65ee8d707aefda84/docs/handoffs/v1.2.8-daily-worker-rollback.md)。
