import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const npm = process.env.npm_execpath;
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json')));
const output = path.join(root, '.npm-preview');

test('the preview installs from the tarball into a fresh offline consumer, handles a missing artifact and has no runtime dependencies', () => {
  assert.ok(npm, 'Run npm run test:preview.');
  execFileSync(process.execPath, [npm, 'run', 'pack:preview'], {cwd: root});
  const trial = mkdtempSync(path.join(output, 'consumer-'));
  try {
    const cwd = path.join(trial, 'project');
    mkdirSync(cwd);
    writeFileSync(path.join(cwd, 'package.json'), '{"private":true}\n');
    const tar = path.join(output, pkg.name + '-' + pkg.version + '-preview.1.tgz');
    execFileSync(process.execPath, [npm, 'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', '--no-save', '--engine-strict',
      '--cache', path.join(trial, 'empty-cache'), tar], {cwd});
    const installed = path.join(cwd, 'node_modules', pkg.name);
    const manifest = JSON.parse(readFileSync(path.join(installed, 'package.json')));
    assert.equal(manifest.private, true);
    assert.equal(manifest.name, pkg.name);
    assert.equal(manifest.engines.node, '>=22 <23 || >=24 <25 || >=26.11.1 <27');
    assert.deepEqual(Object.keys(manifest.dependencies ?? {}), []);
    assert.deepEqual(Object.keys(manifest.scripts ?? {}), []);
    // Exercise npm's linked executable and its shebang, not the .mjs file through node.
    const bin = path.join(cwd, 'node_modules', '.bin', pkg.name);
    const run = args => spawnSync(bin, args, {cwd, encoding:'utf8',
      env: {...process.env, PATH: path.dirname(process.execPath) + path.delimiter + process.env.PATH}});

    const positive = run(['demo']);
    assert.equal(positive.status, 0);
    assert.deepEqual(JSON.parse(positive.stdout), {
      change:'example', stage:'apply', issues:[], structuralOnly:true, semanticQuality:'unverified',
    });
    const demoFiles = 'skills/aes-spec-flow/toolkit/examples';
    cpSync(path.join(installed, demoFiles), path.join(cwd, 'fictional project'), {recursive:true});
    rmSync(path.join(cwd, 'fictional project', 'check.txt'));
    const negative = run(['evidence', 'lint', '--root', 'fictional project', '--changes-dir', 'changes', '--change','example','--stage','apply']);
    assert.equal(negative.status, 1);
    assert.deepEqual(JSON.parse(negative.stdout).issues, ['task 1.1: missing ordered CHECK observation with a local artifact']);
    assert.notEqual(run(['demo','--unexpected']).status, 0);
  } finally { rmSync(trial, {recursive:true, force:true}); }
});
