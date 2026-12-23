// Pack only reviewed inputs in a fresh staging tree. Do not pack the repository root.
import {chmodSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync, linkSync, existsSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {isDeepStrictEqual, parseArgs} from 'node:util';
import {root, json, inventory} from './core.mjs';
import {publicationRepository} from './npm-release.mjs';

const {values} = parseArgs({options: {release: {type: 'boolean'}}});
const release = values.release === true;
const repository = publicationRepository();
const pkg = json(join(root, 'package.json'));
const catalog = json(join(root, 'catalog.json'));
const buildReceipt = json(join(root, 'dist/build-receipt.json'));
// The registry scope must not change the existing CLI or plugin identity.
if (pkg.name !== '@fundlix/suite' || catalog.name !== 'agent-engineering-suite' ||
    pkg.version !== catalog.version || buildReceipt.version !== pkg.version) {
  throw Error('Package, catalog and standalone build must agree.');
}
const engines = {node: '>=22 <23 || >=24 <25 || >=26.11.1 <27'};
const inputs = {'README.md': 'packaging/npm/README.md'};
for (const name of [
  'LICENSE', 'THIRD_PARTY_NOTICES.md', 'catalog.json',
  'bin/agent-engineering-suite.mjs', 'bin/spec-flow.mjs', 'bin/skills.mjs',
  'scripts/core.mjs', 'scripts/install-skills.mjs', 'scripts/managed-skill-transaction.mjs', 'lib/operations.mjs',
  'examples/work-overlap/compare.mjs', 'examples/release-evidence/review.mjs',
  'examples/work-overlap/example.json', 'examples/release-evidence/example.json',
  'examples/ops/window.json', 'examples/ops/restart.json',
]) inputs[name] = name;

// Reuse the versioned standalone allowlist. Ship one copy of each canonical Skill, never dist/.
const prefix = 'standalone/all/';
const approved = Object.fromEntries(Object.entries(buildReceipt.files)
  .filter(([name]) => name.startsWith(prefix))
  .map(([name, hash]) => [name.slice(prefix.length), hash]));
if (!isDeepStrictEqual(approved, inventory(join(root, 'skills')))) {
  throw Error('Skill inventory differs from the standalone build receipt. Review changes and rebuild first.');
}
for (const name of Object.keys(approved)) inputs['skills/' + name] = 'skills/' + name;

if (!process.env.npm_execpath) throw Error('Run npm run pack:preview or npm run pack:release.');
const folder = release ? '.npm-release' : '.npm-preview';
const out = join(root, folder);
mkdirSync(out, {recursive: true});
if (lstatSync(out).isSymbolicLink() || !lstatSync(out).isDirectory()) throw Error('Invalid package output directory.');
const area = mkdtempSync(join(out, 'stage-'));
const stage = join(area, 'package');
try {
  for (const [dst, src] of Object.entries(inputs)) {
    const file = join(root, src);
    if (!lstatSync(file).isFile() || realpathSync(file) !== resolve(root, src)) throw Error('Invalid package input: ' + src);
    mkdirSync(dirname(join(stage, dst)), {recursive: true});
    copyFileSync(file, join(stage, dst));
  }
  chmodSync(join(stage,'bin/agent-engineering-suite.mjs'), 0o755);
  const manifest = {
    name: pkg.name, version: release ? pkg.version : pkg.version + '-preview.1',
    ...(release ? {publishConfig: {access: 'public'}} : {private: true}),
    description: 'Check engineering evidence and install only the project Skills you choose.', type: 'module',
    license: pkg.license, engines, bin: {[catalog.name]: 'bin/agent-engineering-suite.mjs'},
    files: Object.keys(inputs),
    repository: {type: 'git', url: 'git+https://github.com/' + repository + '.git'},
    homepage: 'https://github.com/' + repository + '#readme',
    bugs: {url: 'https://github.com/' + repository + '/issues'},
  };
  writeFileSync(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  const run = spawnSync(process.env.npm_node_execpath ?? process.execPath, [process.env.npm_execpath,'pack','--offline','--ignore-scripts','--cache',join(area, 'cache'),'--json'], {cwd: stage, encoding: 'utf8'});
  if (run.error) throw run.error;
  if (run.status !== 0) throw Error(run.stderr || 'npm pack failed');
  const [receipt] = JSON.parse(run.stdout);
  const expected = ['package.json', ...Object.keys(inputs)].sort();
  if (JSON.stringify(receipt.files.map(f => f.path).sort()) !== JSON.stringify(expected)) throw Error('Unexpected packaged file list.');
  const filename = manifest.name.slice(1).replace('/', '-') + '-' + manifest.version + '.tgz';
  if (receipt.filename !== filename) throw Error('Unexpected tarball name');
  const packed = join(stage, filename), dest = join(out, filename);
  if (existsSync(dest)) {
    if (!lstatSync(dest).isFile() || !readFileSync(packed).equals(readFileSync(dest))) {
      throw Error('Different artifact already exists: move the existing tarball before repacking.');
    }
  } else linkSync(packed, dest);
  console.log(JSON.stringify({artifact: folder + '/' + filename, files: expected.length, bytes: receipt.size, integrity: receipt.integrity, published: false}, null, 2));
} finally {
  rmSync(area, {recursive:true, force:true});
}
