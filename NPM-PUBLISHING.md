# Publishing @fundlix/suite

The [release workflow](.github/workflows/publish.yml) publishes the tested Suite archive to the public npm registry. Ordinary commits and PRs cannot publish. A PR touching the publisher runs the tests and an offline dry run without an OIDC token.

## Package owner setup

In the [npm package settings](https://www.npmjs.com/package/@fundlix/suite/access), add GitHub Actions as a trusted publisher. Select owner `hpoenixf`, repository `fundlix-suite`, workflow filename `publish.yml`, environment `npm-production`, and allow npm publish. This binding belongs to Suite alone. Do not add an npm token to GitHub. Fundlix Suite is the same immutable GitHub repository (ID 1436819866) under its new name; historic npm versions retain the source URL and provenance recorded when published. Review the current trusted publisher connection before changing it. If a replacement is necessary, use the same owner, exact repository, workflow, environment and publish-only scope; retain a working connection until the new connection has a successful legitimate publish. Existing release tags and attestations must not be moved or recreated.

Use GitHub rulesets to restrict creation of `npm-v*.*.*` tags to the owner and prevent updates or deletions. Restrict the `npm-production` environment to these tags. The workflow independently checks the repository and releasing account IDs, tag creation event, main history and version. Keep workflow changes under review.

## Publish a stable release

1. Merge the package version, catalog, generated bundles and tests to main. Confirm the compatibility checks for that commit.
2. Run `npm run validate`, `npm test` and `npm run test:release` in a clean checkout. The root manifest remains private. The archive in `.npm-release/` contains the public package.
3. As the repository owner, push one annotated tag `npm-vX.Y.Z` pointing at that commit. Do not move or reuse a release tag.
4. In [Actions](https://github.com/hpoenixf/fundlix-suite/actions/workflows/publish.yml) check the verify, publish and consumer jobs. Only publish has OIDC permission. It downloads the exact artifact by ID and checks its digest and tag again. A new version must exceed latest. Only a version-specific absence permits upload.
5. The consumer checks the registry integrity, latest, provenance metadata and public tarball digest. It installs that download in an empty project and exercises the Ops CLI. A missing receipt or a failed consumer job does not establish that upload failed.

If npm rejects the publisher identity, correct the package binding and rerun the failed job on the original tag. Check npm first. Existing versions skip the upload and go through public verification. When only the consumer fails, rerun that job.
