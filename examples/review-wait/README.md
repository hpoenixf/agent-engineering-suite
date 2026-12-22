# Time to first review

Run this example with the fictional local export:

```sh
node examples/review-wait/report.mjs examples/review-wait/example.json
node --test examples/review-wait/report.test.mjs
```

The export is a JSON array. Each pull request has an `openedAt` timestamp
and a `reviews` array. Each event has a `kind`, an `actor` and a
`submittedAt` timestamp. Only events with kind `review` and actor `human`
count. The example makes no network requests.

Wait is elapsed wall-clock time from opening to the earliest human review.
Timestamps must include a timezone and use a real calendar date. Requests
with a missing or invalid opening time, or with a missing or invalid human
review time or one before opening, count as invalid. A null request or a
review list containing a non-object entry also counts as one invalid request.
Requests with no human review count as unreviewed. Both groups are
excluded from the mean. The example reports one reviewed request with a
30-minute wait, one unreviewed request and one invalid request.

## Compare two releases / 两个版本分别等了什么

This [fictional timeline](release-example.json) reuses the first-human-review rule above and adds acceptance and post-release reopen observations. It runs on local JSON and changes nothing.

```sh
node examples/review-wait/release-report.mjs examples/review-wait/release-example.json
node --test examples/review-wait/*.test.mjs
```

Pick release cohorts whose publish times lie in the inclusive UTC reporting window (`from` through `through`). The sample covers 2026-04-01 00:00 through 2026-04-07 00:00 UTC. Review wait runs from PR open to first human review; acceptance wait from that review to the recorded acceptance; reopen wait from publish to the first recorded reopening of the item. The release-window start selects the cohort, not the first timestamp of each PR. No event after the cut-off receives credit.

| Fictional cohort / 虚构批次 | Input items / 条数 | Review mean / 审查等待 | Acceptance mean / 验收等待 | Reopens / 重开 |
| --- | --- | --- | --- | --- |
| example-a | 3 | 30 min (1 measured, 1 not observed, 1 unknown) | 240 min (1 measured, 2 unknown) | 1 out of 2 known; 1 unknown |
| example-b | 2 | 52.5 min (2 measured) | 60 min (1 measured, 1 unknown) | 0 out of 1 known; 1 unknown |

The report shows each item ID, interval status and reason. Means divide by the number of measured intervals, not the cohort size. A missing timestamp or incomplete monitoring is unknown, not zero. No observed reopening means the provided monitoring covered the cut-off without an event; it does not assert the item will never reopen. Cohorts have different observation lengths after publication, so their reopen fractions are not a comparison of release quality.

看分母再看均值：只对真实记录了起止时间的区间求平均。只在跟踪覆盖到截止时，才把没记录到的重开算作未观察；缺覆盖是未知。两个版本上线后观察时长不同，不能据此排名。

**What to improve / 可核对的下一步：** In the fixture, A-1 waited 30 minutes for review and 240 more for acceptance. Its recorded reason is that the first check referred to an earlier package (see the [separate review-decision example](../release-evidence/history.md)). Record the artifact and the evidence timestamp in the next cohort. Then check how often an old artifact blocks acceptance, using the same denominator, rather than attributing waits to individual people. / A-1 的卡点不是审查慢，而是初次证据对应旧制品。下一轮记录制品对应关系和证据时间，再看同口径分母里旧证据挡住了几次验收。这里的原因是虚构记录，不是程序通过时间差猜出来的。
