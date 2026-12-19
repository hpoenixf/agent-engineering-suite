// Pack only reviewed inputs in a fresh staging tree. Do not pack the repository root.
import {chmodSync, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync, linkSync, existsSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const kit = 'skills/aes-spec-flow/toolkit';
// Compatibility of the standalone npm preview only; the full toolchain still has its own baseline.
const previewNode = '>=22 <23 || >=24 <25 || >=26.11.1 <27';
const inputs = {
  'LICENSE': 'LICENSE',
  'README.md': 'packaging/npm/README.md',
  'bin/agent-engineering-suite.mjs': 'bin/agent-engineering-suite.mjs',
};
for (const name of [
  'LICENSE', 'NOTICE.md', 'bin/spec-evidence.mjs', 'src/evidence.mjs', 'examples/check.txt',
  'examples/changes/example/tasks.md', 'examples/changes/example/evidence.md', 'examples/changes/example/completion.json',
]) inputs[kit + '/' + name] = kit + '/' + name;

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
if (!process.env.npm_execpath) throw Error('Run npm run pack:preview from the checkout.');
const out = join(root, '.npm-preview');
mkdirSync(out, {recursive: true});
if (lstatSync(out).isSymbolicLink() || !lstatSync(out).isDirectory()) throw Error('Invalid preview output directory.');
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
    name: pkg.name, version: pkg.version + '-preview.1', private: true,
    description: 'Local structural evidence CLI preview from Agent Engineering Suite', type: 'module',
    license: pkg.license, engines: {node: previewNode}, bin: {[pkg.name]: 'bin/agent-engineering-suite.mjs'},
    files: Object.keys(inputs), repository: 'github:hpoenixf/agent-engineering-suite',
  };
  writeFileSync(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  const run = spawnSync(process.execPath, [process.env.npm_execpath,'pack','--offline','--ignore-scripts','--cache',join(area, 'cache'),'--json'], {cwd: stage, encoding: 'utf8'});
  if (run.error) throw run.error;
  if (run.status !== 0) throw Error(run.stderr || 'npm pack failed');
  const [receipt] = JSON.parse(run.stdout);
  const expected = ['package.json', ...Object.keys(inputs)].sort();
  if (JSON.stringify(receipt.files.map(f => f.path).sort()) !== JSON.stringify(expected)) throw Error('Unexpected packaged file list.');
  const filename = manifest.name + '-' + manifest.version + '.tgz';
  if (receipt.filename !== filename) throw Error('Unexpected tarball name');
  const packed = join(stage, filename), dest = join(out, filename);
  if (existsSync(dest)) {
    if (!lstatSync(dest).isFile() || !readFileSync(packed).equals(readFileSync(dest))) {
      throw Error('Different artifact already exists: move the existing tarball before repacking.');
    }
  } else linkSync(packed, dest);
  console.log(JSON.stringify({artifact: '.npm-preview/' + filename, files: expected.length, integrity: receipt.integrity, published: false}, null, 2));
} finally {
  rmSync(area, {recursive:true, force:true});
}
