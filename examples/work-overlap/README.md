# Compare two declared write scopes / 两个会话会改到同一文件吗？

[Proposal #4](https://github.com/hpoenixf/agent-engineering-suite/issues/4) · [Roadmap #3](https://github.com/hpoenixf/agent-engineering-suite/issues/3)

A developer is preserving a report date. Another is adding export. Both plan to edit `src/store.mts`. The example compares their declarations in memory and suggests which files to discuss. It never opens a declared path.

甲在修复报告日期，乙要添加导出，两人都计划改 `src/store.mts`。示例只比较主动声明的路径，不扫描仓库、不访问网络、不分配任务，也不会锁定文件。

## Try it / 使用

From the repository root with Node 26.11.1–26.x, run the example or the isolated checks. 在仓库根目录任选一条命令，无需安装依赖。

```sh
node examples/work-overlap/example.mjs
node --test examples/work-overlap/compare.test.mjs
```

Expected result for [the fictional pair](example.json) / 两份虚构声明的预期结果

```json
{
  "status": "overlap",
  "writers": ["A", "B"],
  "shared": ["src/store.mts"],
  "exclusive": [["tests/date.test.mts"], ["docs/export.md"]]
}
```

A and B should agree who edits the store first. B can draft the export documentation after checking the date contract. Refresh both declarations when the base changes.

两人先说好谁改共享文件。乙可以先确认日期字段约定，再起草导出文档。基线改变后重新核对两份声明。

## Input and limits / 输入与边界

Call `compareScopes(left, right)` from [compare.mjs](compare.mjs). Each record supplies a unique session ID in `writer`, the same canonical `repository` identifier, an exact 40-character lowercase Git commit in `base`, an explicit `confirmed: true` for current ownership and a nonempty `files` array. Set confirmed to false whenever ownership is uncertain. The caller verifies the revision and freshness. The example cannot detect an outdated declaration on its own.

两份记录需要不同的会话标识、相同的仓库名和完整提交号、当前负责人确认以及非空的文件列表。若无法确认仍在认领，传入 `confirmed: false`。路径须为仓库相对文件名，使用正斜线分隔，仅支持 ASCII 字母、数字和 `._@+-`。不支持空格、中文路径、通配符、目录声明和路径别名。供演示用，可通过 CLI 的 `work` 命令核对。

| Status | Interpretation / 如何使用 |
| --- | --- |
| overlap | Confirm a writer for each shared path. 先协调重叠文件。 |
| disjoint | No exact declared file matches. 两份清单无同名文件，仍需确认接口依赖。 |
| unknown | Read the reason and refresh the declarations. 资料不全、基线不一或路径有歧义，补齐后再判断。 |

The two exclusive lists follow the writer order. They describe only the declarations. No symlink resolution, renames, directory discovery, contract dependency checks or third-party work detection. Treat every result as advisory. 单方声明的路径也可能存在未申报的改动，结果不代表写入授权。
