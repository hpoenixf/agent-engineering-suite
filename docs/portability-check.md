# Test Spec Flow in an unrelated project / 在无关项目里试跑 Spec Flow

Does a checked-off task still pass if its proof file goes missing? This exercise checks one module, Spec Flow, in a blank npm project. It does not clone Fundlix, install a Skill, or sign in to any model. Run the commands in one POSIX shell from a writable scratch directory with Node 22.x, 24.x, or 26.11.1–26.x. npm registry access is only needed for installation; the evidence checks are local.

这次只试一个问题：任务都勾完了，证明文件不见了，还能通过吗？下列命令在新建的临时项目运行，只检查 Spec Flow，不需要 Fundlix、Skill 或模型账号。用同一个终端依次执行；首次安装需要访问 npm，后面的检查都是本地操作。

## 1. Install the pinned CLI / 安装固定版本

```sh
project=$(mktemp -d "$PWD/suite-portability.XXXXXX") && cd "$project" || exit 1
printf '%s\n' '{"private":true}' > package.json
npm install --ignore-scripts --no-audit --no-fund --save-exact --engine-strict @fundlix/suite@0.4.0
cli=./node_modules/.bin/agent-engineering-suite
"$cli" --version
```

Expect `0.4.0`. Keep your existing project untouched. / 应看到 `0.4.0`，原有项目不改动。

## 2. Check a small fictional change / 准备一个小例子

```sh
change=openspec/changes/link-check
mkdir -p "$change"
printf '%s\n' '[Read the guide](guide.md)' > README.md
printf '%s\n' 'Example guide' > guide.md
test -s guide.md || exit 1
printf '%s\n' 'guide.md exists and is nonempty' > check.txt
printf '%s\n' '- [x] 1.1 [check-only] Check that the guide exists' > "$change/tasks.md"
cat > "$change/evidence.md" <<EOF
## Observation Log

| Date / phase | Evidence ID | Task | Command | Actual result | Artifact | Revision | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| $(date -u +%F) CHECK | EV-01 | 1.1 | test -s guide.md | passed: guide exists and is nonempty | check.txt | tutorial-v1 | observed-run |
EOF
"$cli" evidence lint --change link-check --stage apply
```

Expected: exit 0, `"issues": []`, `"structuralOnly": true`, and `"semanticQuality": "unverified"`. The actual check above verifies that the guide exists and is nonempty; the linter only checks whether the recorded observation and its artifact satisfy the required structure. It does not rerun the check or read the guide for quality.

预期退出码为 0，`issues` 为空，语义质量仍是 `unverified`。实际执行的检查只是看说明文件存在且非空；Suite 不会重跑这条命令，也不判断说明写得好不好。

## 3. Hide the evidence and check again / 暂时移走证据再查

```sh
mv check.txt check.omitted.txt
status=0
"$cli" evidence lint --change link-check --stage apply || status=$?
mv check.omitted.txt check.txt
printf 'negative exit: %s\n' "$status"
test "$status" -eq 1
```

Expected: exit 1 with `task 1.1: missing ordered CHECK observation with a local artifact`. Nothing else about the task changed. / 预期退出码为 1，指出任务 1.1 缺少带本地文件的 CHECK 记录。任务勾选状态没有变化。

**Maintainer observation / 维护者复跑记录：** Linux x86-64, Node 24.24.0, npm 11.21.3, public package 0.4.0. A fresh project with an empty npm cache installed in 15 seconds on this run; the two checks returned exits 0 and 1 respectively. This is one machine's setup time, not a performance target, an independent rerun, or an adoption report.

For a second test using actual public project files, [compare Fastify and Vite package layouts](portability-public-manifests.md). A real monorepo case shows why an existing proof file may still be for the wrong package. / 再看两种真实开源项目布局：同样有证据文件，也可能检查的是错包。

## If you record your trial / 怎样记录结果

If you later choose to try the same check in a separate project, record only information you can share. The starter exercise above does not count as a project adopting Suite. / 如在独立项目里试用，可复制这份简表，并只保留获准分享的信息。上面的教程跑通，不等于新项目采用了 Suite。

| Field / 字段 | What to record / 记录什么 |
| --- | --- |
| Project and module / 项目和模块 | Public commit or anonymous project alias; module and exact Suite/Node versions; OS. / 公开提交或脱敏代号、模块、Suite 与 Node 版本、系统。 |
| Preparation / 准备 | New checkout or warm cache, setup time, first obstacle, required edits, or why setup stopped. / 冷热缓存、准备耗时、首个卡点、改了什么；若没走通，写明停在哪。 |
| Result / 结果 | Exact commands, expected and actual exit codes, and the first useful finding. If nothing new was found, say so. / 命令、预期和实际退出码、发现的问题；没有新发现就如实记录。 |
| Evidence and limits / 证据和边界 | Redacted finding or public reproducible link; what was not tried; no private paths, transcripts, fixtures, or credentials. / 脱敏结果或公开复现链接、未验证事项；不贴私人路径、日志原文、内部样本或密钥。 |
| Who used it / 谁用的 | Fixture rerun by a Suite maintainer, independent developer rerun, or actual integration adopted by a project. Do not infer one from another. / 维护者复跑、独立读者复验、外部项目实际接入分三类，不能相互替代。 |

See the [evidence format](../skills/aes-spec-flow/toolkit/docs/evidence-format.md) for the field meanings and [project checks](project-checks.md) for using the CLI in an existing repository.
