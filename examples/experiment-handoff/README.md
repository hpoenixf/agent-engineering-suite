# Can a second reader inspect this experiment? / 第二位读者能复核这次实验吗？

This is a synthetic candidate exercise for [#50](https://github.com/hpoenixf/agent-engineering-suite/issues/50), not a model evaluation or a release gate. Both packages are fictional; the revision, model, runtime and reproduction command are illustrative. The text files and their hashes are real.

这是交接材料的离线练习，不验证模型能力，也不决定发版。两个包的任务、修订号、模型及执行命令都是虚构示例；输入、输出文件和对应摘要可以实际复核。

## Inspect the two packages / 复核两份材料

From the repository root:

1. Copy the [baseline](baseline/receipt.json) and [candidate](candidate/receipt.json) directories to a scratch directory. Do not execute commands recorded in the receipts.
2. Read both receipts. Check the code revision and environment, input digest, declared variable, model, strategy, budget, seed, output digest, reproduction command and explicitly unexecuted steps.
3. Read both input and output files. Independently compute SHA-256 for each file (for example, use the OS's trusted hashing tool) and compare against the receipt. The input digests match; the output digests differ.
4. Record a material/comparison finding and the remaining unknowns. Do not turn different answers into a quality score. Leave external replay pending unless a reader actually performs it.

## Four checks / 四种情况

Apply the hypothetical edits to a copied receipt, not the committed fixtures. These are manual decision examples, not a new parser, simulation or execution engine.

| Case / 情况 | Reader observation / 复核结论 |
| --- | --- |
| Unchanged fixtures | Material is inspectable, the declared change is strategy only, and outputs differ; semantic quality and execution are unverified. |
| Omit candidate seed | Evidence incomplete: the missing seed prevents checking the stated controls. |
| Modify candidate input text and refresh its input hash | Inputs differ even though the hash verifies; the comparison is not controlled. |
| Change candidate model as well as strategy | Two changed variables; no single-variable attribution. |

如果输入真的改动了，更新摘要只能证明新摘要对应新文件，不能证明对照的输入一致。若模型与策略同时变化，也不能把差异归因于策略。缺项、不可比和输出不同是三种不同结论。

## Reuse existing modules / 复用现有模块

- `spec-flow`: connect a claimed observation to a concrete artifact. It checks evidence structure, not model quality or experiment control.
- `history`: preserve the failed or changed attempts and exact revision rather than replacing them with the latest receipt.
- `workflow` and [handoff](../../docs/handoff.md): name the reviewer, unexecuted work, remaining risks and next owner.
- [Release-evidence example](../release-evidence/README.md): demonstrates identity and receipt matching, but does not yet compare experiment inputs, single-variable controls or seeds.

Gap: existing modules have no dedicated experiment-comparison contract. This exercise checks whether the current handoff approach makes the gap concrete. It does not introduce another evaluation service; a second-reader observation is still needed before proposing a formal specification.

交还时保留原始两份包和有差异的副本，记录每份摘要、复核人、完成项目和未完成项目。外部独立复核当前均为待验证。
