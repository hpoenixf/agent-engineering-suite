# npm release automation / npm 自动发布

Pull requests continue to run the read-only compatibility matrix. A green PR does not publish a package, create a tag, or change contributor merge permissions.

For a release, version package.json, catalog.json and the checked-in standalone build together. After the reviewed changes reach main, create the matching protected stable Git tag. The release workflow checks that the tag is new, protected, and points to main history, then runs tests and installs the exact staged archive in an empty offline consumer. Existing or older registry versions are not republished. The publisher downloads just that archive, verifies its identity and checksum, and uses npm Trusted Publishing with provenance. A final credential-free job downloads the exact public version, compares its bytes to the approved archive, installs it in a fresh prefix and runs the demo. The publisher does not use a long-lived npm token or rebuild the archive.

One-time setup, if not yet configured: restrict suite release tags to trusted maintainers, and bind the existing @fundlix/suite package to the repository, publish.yml workflow, and npm-production environment in npm Trusted Publishing. The workflow does not create those settings. Do not create a tag merely to validate configuration: validate the archive offline and inspect repository and npm settings read-only first.

PR 仍走只读兼容矩阵；测试绿不等于发布。正式发布只接受 main 历史上与包版本匹配的新受保护标签。CI 用空环境安装待发归档，发布作业只使用校验过的同一个归档。已有版本不重发，不使用长期 npm Token。Team 尚未绑定时先核对标签保护和 npm Trusted Publisher，不试发、不自动放宽权限。
