# What two Suite checks would have noticed / 两类 Suite 检查在历史记录里能看出什么

[Follow-up #36](https://github.com/hpoenixf/agent-engineering-suite/issues/36) · five selected cases from public GitHub history, not a benchmark of detection rates. We reran two existing read-only checks, one for file scopes and one for issue availability. Inputs were frozen at the UTC times below. Later edits and decisions are kept out of the runner and used only as a comparison.

选取三个需要核查的真实场景和两条正常对照，只用当时已经公开的 PR 差异和认领记录。回放不代表当时已经运行了 Suite，也不能证明提前阻止了事故、节省了工时或有外部项目采用。

## Reproduce / 离线复跑

From this checkout, run with Node.js 24.24.0; no dependencies, accounts or internet needed after checkout.

```sh
node examples/public-maintainer-replay/replay.mjs
node --test examples/work-overlap/compare.test.mjs examples/contribution-availability/availability.test.mjs
```

The [frozen inputs](public-inputs.json) link each PR to its exact base and head. The evaluator files at [`ede0fc0`](https://github.com/hpoenixf/agent-engineering-suite/tree/ede0fc07d921c1132575475434d0dee93fc83b28/examples) are the reference versions. PR labels identify the two public changes, not two verified people. For issue history, the explicitly claiming maintainer and originating PR use the same alias; labels, casual references and later records do not count as claims. The fixture scope is just the cited issue timelines and public linked work, not private activity or an exhaustive GitHub search.

## Read the output / 怎么理解结果

| Available by UTC / 冻结时点 | Case / 例子 | Existing check / 实际输出 | Later public check / 对照 |
| --- | --- | --- | --- |
| Dec 22 05:38 | Suite #43 fork guide and #44 auto-claim guide | `overlap`, `CONTRIBUTING.md` | The original fork guide said to keep the manual process, while the other PR described self-claim. [#43's merged change](https://github.com/hpoenixf/agent-engineering-suite/pull/43) removed the redundant manual-only sentence. The detector names the file, not the contradiction. |
| Dec 22 05:38 | Data #52 fork guide and #54 auto-claim guide | `overlap`, both READMEs | One changed the navigation near the top; the other appended a section. The [later #54 diff](https://github.com/hpoenixf/fundlix-data/pull/54/files) preserved both contributions. A file notice was useful for review, but it would be a false alarm if it were called a merge conflict. |
| Dec 22 05:24 | Eval #147 fork guide and #148 reader replay | `disjoint`, no common file | Separate files in the frozen diffs and both changes were merged ([#147](https://github.com/hpoenixf/fundlix-eval/pull/147), [#148](https://github.com/hpoenixf/fundlix-eval/pull/148)). Matching paths are not the only way two changes can affect each other. |
| Dec 20 17:48 | Data #42 no assignee, but already claimed | `active` | The [claim](https://github.com/hpoenixf/fundlix-data/issues/42#issuecomment-7891493749) and [linked PR](https://github.com/hpoenixf/fundlix-data/pull/43) already existed, so an empty assignee list did not make it available. The later issue remains open; active is not complete. |
| Dec 22 05:18 | Data #53 open starter | `available` | [Issue #53](https://github.com/hpoenixf/fundlix-data/issues/53) had no visible assignment, claim or linked PR at the recorded snapshot; check again before claiming. |

For the narrow question “does the record show a real coordination problem?”, treating every non-clear result as an alert gives **2 hits, 1 over-alert, 2 correct clears, 0 misses, 0 insufficient-input rows** in these selected records. The Data README alert is correct as a file-overlap notice and too broad as a claim of conflict. No additional detector rule was added. A reviewer still has to compare the wording and hunks, verify ownership and decide what to do. Missing or stale inputs remain unknown or need confirmation in the existing unit tests; the five snapshots are not a representative sample.

按「是否有实际协调问题」而非「是否同一个文件」统计：两次命中、一次提醒过宽、两次正确放行、未观察到漏报或资料不足。Data 两个 README 的同文件提示是对的，但不能说它们发生了合并冲突。语义、实际冲突和接手许可仍由人工判断；五个选例不能外推正确率。
