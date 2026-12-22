# One module, two public package layouts / 一个模块，两种真实项目布局

Can the same structural evidence linter handle a package at the repository root and one nested in a monorepo? We checked the actual public package manifests from Fastify and Vite against the published Suite CLI. We did not clone or build either project, install their dependencies, contact the maintainers, or verify that they use Suite. The manifests below are real; the check and the deliberately wrong evidence pointer are our own experiment.

不是用空项目模拟目录差异：这次核对的是两个开源项目固定提交中的公开 manifest。仅取所需文件，不执行它们的源码，也不代表项目作者或团队采用了 Suite。

| Project / 项目 | Pin and inspected path / 固定提交与文件 | Observed identity / 核对结果 |
| --- | --- | --- |
| Fastify 5.6.2 | [Repository root package.json](https://github.com/fastify/fastify/blob/f15d4eaba03d86786bec2de7aed1236718c813f9/package.json) | `fastify@5.6.2` |
| Vite 7.2.0 | [packages/vite/package.json](https://github.com/vitejs/vite/blob/8293de0e17af8a876d49761ed6651bd38b709174/packages/vite/package.json) | `vite@7.2.0` |
| Vite workspace root, negative control / 负例 | [Repository root package.json](https://github.com/vitejs/vite/blob/8293de0e17af8a876d49761ed6651bd38b709174/package.json) | `@vitejs/vite-monorepo`, no package version; not the Vite package / 不是目标包 |

## Reproduce / 复跑

Start in a writable scratch directory. Use Node 24 and the pinned Suite 0.4.0. Network access is needed for the npm package and three public manifests only. After preparing these files the validation is offline. None of the commands below installs an upstream dependency.

```sh
trial=$(mktemp -d "$PWD/suite-manifest-check.XXXXXX") && cd "$trial" || exit 1
mkdir -p cli fastify vite/packages/vite
printf '%s\n' '{"private":true}' > cli/package.json
npm install --prefix cli --save-exact --ignore-scripts --no-audit --no-fund @fundlix/suite@0.4.0
cli="$PWD/cli/node_modules/.bin/agent-engineering-suite"
curl -fsSL -o fastify/package.json https://raw.githubusercontent.com/fastify/fastify/f15d4eaba03d86786bec2de7aed1236718c813f9/package.json
curl -fsSL -o vite/package.json https://raw.githubusercontent.com/vitejs/vite/8293de0e17af8a876d49761ed6651bd38b709174/package.json
curl -fsSL -o vite/packages/vite/package.json https://raw.githubusercontent.com/vitejs/vite/8293de0e17af8a876d49761ed6651bd38b709174/packages/vite/package.json
test "$(git hash-object fastify/package.json)" = "227c02f64cacb9f92c34776547193e311cfb62ef" || exit 1
test "$(git hash-object vite/package.json)" = "688b267ea786fa0a18c6ec76562d373c340998af" || exit 1
test "$(git hash-object vite/packages/vite/package.json)" = "fca4d3c27f88085e75482c245d44e9b7eb445819" || exit 1

check_identity() {
  node --input-type=module -e 'import {readFileSync} from "node:fs";
    const [file, name, version] = process.argv.slice(1);
    const actual = JSON.parse(readFileSync(file, "utf8"));
    console.log(JSON.stringify({name: actual.name, version: actual.version ?? null}));
    if (actual.name !== name || actual.version !== version) process.exit(1);
  ' "$@"
}
for sample in fastify vite; do
  (
    cd "$sample" || exit 1
    if [ "$sample" = fastify ]; then
      artifact=package.json; version=5.6.2
    else
      artifact=packages/vite/package.json; version=7.2.0
    fi
    check_identity "$artifact" "$sample" "$version" || exit 1
    change=openspec/changes/manifest-proof
    mkdir -p "$change"
    printf '%s\n' '- [x] 1.1 [check-only] Confirm the named package identity' > "$change/tasks.md"
    cat > "$change/evidence.md" <<EOF
## Observation Log

| Date / phase | Evidence ID | Task | Command | Actual result | Artifact | Revision | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| $(date -u +%F) CHECK | EV-01 | 1.1 | check_identity | passed: package name and version matched | $artifact | $version | observed-run |
EOF
    "$cli" evidence lint --change manifest-proof --stage apply
  ) || exit 1
done
```

Expect exit 0 for both identity checks and both structural lints. In Vite only, try pointing the ledger's **Artifact** column at the unrelated root manifest:

```sh
(
  cd vite || exit 1
  change=openspec/changes/manifest-proof
  cp "$change/evidence.md" "$change/correct.md"
  sed 's#packages/vite/package.json#package.json#' "$change/correct.md" > "$change/evidence.md"
  structural=0
  "$cli" evidence lint --change manifest-proof --stage apply || structural=$?
  status=0
  check_identity package.json vite 7.2.0 || status=$?
  mv "$change/correct.md" "$change/evidence.md"
  printf 'Vite root: structural=%s identity=%s\n' "$structural" "$status"
  test "$structural" -eq 0 && test "$status" -eq 1
)
```

## What happened / 实测结果

Maintainer run on 2026-12-22 UTC with published Suite 0.4.0, Node 24.24.0, Linux x86-64. Installing the CLI once from an empty npm cache took 25 seconds on this run; this is a single setup observation, not a speed guarantee. We read the pinned files through GitHub and confirmed all three objects before testing; the URLs above let another reader obtain the same bytes. Both correct identities and lints exited 0. After the intentional wrong pointer, the Vite lint still exited 0 with `semanticQuality: unverified`, while the independent package identity check exited 1. No package installation or authentication was needed in either sample root; Suite was installed only once in the separate `cli` directory.

The friction was choosing the path for the intended package. Fastify needed no deeper path; Vite did. A structural check can establish that the referenced file exists, not that it describes the package you meant. Keep the separate identity check if you reuse this on a monorepo. This run provides reproducible project-layout evidence, not upstream adoption, model behavior, or an independent reader's verification.

维护者复跑：Fastify 根目录就是目标文件；Vite 必须写 `packages/vite/package.json`。把证据路径故意改成 Vite 根 manifest 后，结构仍通过，但独立身份校验拒绝。这不表示结构检查承诺过业务语义，也不表示两家团队采用了 Suite。真实外部试用仍按 [#16](https://github.com/hpoenixf/agent-engineering-suite/issues/16) 分开收集。
