# Publishing @fundlix/suite

The [release workflow](.github/workflows/publish.yml) publishes the tested Suite archive to the public npm registry. Ordinary commits and PRs cannot publish. A PR touching the publisher runs the tests and an offline dry run without an OIDC token.

## Package owner setup

In the [npm package settings](https://www.npmjs.com/package/@fundlix/suite/access), add GitHub Actions as a trusted publisher. Select owner `hpoenixf`, repository `agent-engineering-suite`, workflow filename `publish.yml`, environment `npm-production`, and allow npm publish. This binding belongs to Suite alone. Do not add an npm token to GitHub.

Use GitHub rulesets to restrict creation of `npm-v*.*.*` tags to the owner and prevent updates or deletions. Restrict the `npm-production` environment to these tags. The workflow independently checks the repository and releasing account IDs, tag creation event, main history and version. Keep workflow changes under review.

## Publish a stable release

1. Merge the package version, catalog, generated bundles and tests to main. Confirm the compatibility checks for that commit.
2. Run `npm run validate`, `npm test` and `npm run test:release` in a clean checkout. The root manifest remains private. The archive in `.npm-release/` contains the public package.
3. As the repository owner, push one annotated tag `npm-vX.Y.Z` pointing at that commit. Do not move or reuse a release tag.
4. In [Actions](https://github.com/hpoenixf/agent-engineering-suite/actions/workflows/publish.yml) check the verify, publish and consumer jobs. Only publish has OIDC permission. It downloads the exact artifact by ID and checks its digest and tag again. A new version must exceed latest. Only a version-specific absence permits upload.
5. The consumer checks the registry integrity, latest, provenance metadata and public tarball digest. It installs that download in an empty project and exercises the Ops CLI. A missing receipt or a failed consumer job does not establish that upload failed.

If npm rejects the publisher identity, correct the package binding and rerun the failed job on the original tag. Check npm first. Existing versions skip the upload and go through public verification. When only the consumer fails, rerun that job.

## Keep the plugin install command current

After the existing Fundlix package-version check has merged its anonymous, cold-installed npm snapshot, run `node scripts/sync-plugin-docs.mjs` in a clean Suite checkout. Open or refresh one normal docs PR if it changes files; do nothing if the pins already match. The script reads the canonical main snapshot, rechecks npm latest and the matching Suite Git tag, and edits only the three installation commands. A new tag or an unpublished main commit alone never changes them. No push permission is added to the publisher.

When the same monitor already obtained those reads via its official connectors, pipe that run’s public responses into `node scripts/sync-plugin-docs.mjs --public-reads-stdin` instead of fetching them again. The input maps each exact request URL to `{"status":200,"body":…}`: the Fundlix main snapshot, npm latest and the Suite tag catalog (only the snapshot is needed for a no-op). Do not reuse a saved snapshot as a fresh registry read; if any required source is unavailable, leave the docs as they are.
