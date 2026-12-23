import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {inventory, json, root} from '../../scripts/core.mjs';
import {publicationRepository} from '../../scripts/npm-release.mjs';

const npm = process.env.npm_execpath;
// A parent node_modules/.bin/node can shadow the runtime that launched npm.
const node = process.env.npm_node_execpath ?? process.execPath;
const pkg = json(path.join(root, 'package.json'));
const release = process.env.npm_lifecycle_event === 'test:release';
const mode = release ? 'release' : 'preview';

test('install the ' + mode + ' tarball in a fresh offline consumer', async t => {
  assert.ok(npm, 'Run npm run test:preview or npm run test:release.');
  const packed = JSON.parse(execFileSync(node, [npm, 'run', '--silent', 'pack:' + mode], {cwd: root}));
  const tar = path.join(root, packed.artifact);
  assert.equal(packed.published, false);
  assert.ok(statSync(tar).size < 100 * 1024, 'Keep the offline package below 100 KiB');
  const trial = mkdtempSync(path.join(path.dirname(tar), 'consumer-'));
  t.after(() => rmSync(trial, {recursive: true, force: true}));
  const cwd = path.join(trial, 'sample project');
  const home = path.join(trial, 'fresh-home');
  mkdirSync(cwd);
  writeFileSync(path.join(cwd, 'package.json'), '{"private":true}\n');
  execFileSync(node, [npm, 'install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund',
    '--no-save', '--engine-strict', '--cache', path.join(trial, 'empty-cache'), tar], {cwd});
  const installed = path.join(cwd, 'node_modules', pkg.name);
  const manifest = json(path.join(installed, 'package.json'));
  assert.equal(manifest.private, release ? undefined : true);
  assert.equal(manifest.name, '@fundlix/suite');
  const repository = publicationRepository();
  assert.deepEqual(manifest.repository, {type: 'git', url: 'git+https://github.com/' + repository + '.git'});
  assert.equal(manifest.homepage, 'https://github.com/' + repository + '#readme');
  assert.deepEqual(manifest.bugs, {url: 'https://github.com/' + repository + '/issues'});
  assert.deepEqual(manifest.bin, {'agent-engineering-suite': 'bin/agent-engineering-suite.mjs'});
  assert.equal(manifest.publishConfig?.access, release ? 'public' : undefined);
  assert.equal(path.basename(tar), 'fundlix-suite-' + manifest.version + '.tgz');
  assert.equal(manifest.version, release ? pkg.version : pkg.version + '-preview.1');
  assert.equal(manifest.engines.node, '>=22 <23 || >=24 <25 || >=26.11.1 <27');
  assert.deepEqual(Object.keys(manifest.dependencies ?? {}), []);
  assert.deepEqual(Object.keys(manifest.scripts ?? {}), []);
  assert.equal(existsSync(path.join(cwd, '.agents')), false);
  assert.equal(existsSync(path.join(installed, 'dist')), false);

  // Exercise npm's generated shim, including the Windows cmd launcher.
  const command = 'agent-engineering-suite';
  const bin = path.join(cwd, 'node_modules', '.bin', command);
  const env = {...process.env, HOME: home, USERPROFILE: home,
    PATH: path.dirname(node) + path.delimiter + process.env.PATH};
  const run = (...args) => process.platform === 'win32'
    ? spawnSync('cmd.exe', ['/d', '/c', 'node_modules\\.bin\\' + command + '.cmd', ...args], {cwd, encoding: 'utf8', env})
    : spawnSync(bin, args, {cwd, encoding: 'utf8', env});
  function ok(...args) {
    const result = run(...args);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }

  await t.test('read-only demo and real missing-artifact failure', () => {
    assert.equal(run('--version').stdout.trim(), manifest.version);
    assert.deepEqual(ok('demo'), {
      change: 'example', stage: 'apply', issues: [], structuralOnly: true, semanticQuality: 'unverified',
    });
    cpSync(path.join(installed, 'skills/aes-spec-flow/toolkit/examples'), path.join(cwd, 'fictional project'), {recursive:true});
    rmSync(path.join(cwd, 'fictional project', 'check.txt'));
    const negative = run('evidence', 'lint', '--root', 'fictional project', '--changes-dir', 'changes', '--change', 'example', '--stage', 'apply');
    assert.equal(negative.status, 1);
    assert.deepEqual(JSON.parse(negative.stdout).issues, ['task 1.1: missing ordered CHECK observation with a local artifact']);
    assert.notEqual(run('demo', '--unexpected').status, 0);
  });

  await t.test('checkout commands also work from the installed package without installing Skills', () => {
    const events = path.join(installed, 'skills/aes-ops/example.json');
    assert.equal(ok('ops', 'doctor', events).allSucceeded, true);
    const deployment = path.join(installed, 'skills/aes-ops/production.json');
    assert.equal(ok('ops', 'production', deployment, '--issue', '42').complete, true);
    assert.equal(ok('ops', 'plan', 'deploy', 'production', 'v1.2.3').title, '/production v1.2.3');
    assert.equal(ok('ops', 'plan', 'rollback-check', 'production').submitted, false);
    assert.equal(run('ops', 'plan', 'deploy', 'production', 'release/1.2.3').status, 2);
    assert.deepEqual(ok('init', 'custom', 'ops').modules, ['ops']);
    assert.equal(ok('incident', '--example').affectedJobs, 2);
    assert.equal(ok('recovery', '--example').retryAuthorized, false);
    assert.equal(ok('release', '--example').stage[0].binding, 'different-revision');
    assert.deepEqual(ok('work', '--example').shared, ['src/store.mts']);
    // These commands resolve fictional inputs inside the installed package, not the checkout or cwd.
    for (const [command, fixture] of [['incident', 'ops/window.json'], ['recovery', 'ops/restart.json'],
      ['release', 'release-evidence/example.json'], ['work', 'work-overlap/example.json']]) {
      const supplied = path.join(installed, 'examples', fixture);
      const fake = path.join(cwd, 'examples', fixture);
      mkdirSync(path.dirname(fake), {recursive:true});
      writeFileSync(fake, 'not JSON');
      assert.deepEqual(json(supplied), json(path.join(root, 'examples', fixture)));
      assert.deepEqual(ok(command, '--example'), ok(command, supplied));
      assert.equal(run(command, '--example', supplied).status, 1);
      assert.equal(run(command, fake).status, 1);
    }
    writeFileSync(path.join(cwd, 'pair.json'), '[{},{}]');
    assert.equal(ok('work', 'pair.json').status, 'unknown');
    assert.equal(existsSync(path.join(cwd, '.agents')), false);
  });

  await t.test('doctor and history work before installing optional Skills', () => {
    assert.equal(ok('doctor', '--json').ok, true);
    const missing = run('doctor', '--json', '--require', 'history');
    assert.equal(missing.status, 1);
    assert.equal(JSON.parse(missing.stdout).modules.find(m => m.id === 'history').status, 'missing');
    assert.equal(ok('history', 'init').written.length, 5);
    assert.deepEqual(ok('history', 'init').written, []);
    assert.equal(ok('history', 'validate').status, 'valid');
    const found = ok('history', 'search', '--query', 'canonical decisions');
    assert.equal(found.matches[0].path, 'docs/history/time/README.md');
    assert.equal(existsSync(path.join(cwd, '.agents')), false);
  });

  await t.test('starter, custom, and full install only the selected original bytes', () => {
    const target = path.join(cwd, '.agents/skills');
    assert.deepEqual(ok('init').modules, ['spec-flow']);
    assert.equal(run('init', 'custom', 'history,typo', '--apply').status, 1);
    assert.equal(existsSync(target), false);
    assert.deepEqual(ok('init', 'starter', '--apply').modules, ['spec-flow']);
    assert.deepEqual(readdirSync(target).sort(), ['.agent-engineering-suite.json', 'aes-spec-flow']);
    const custom = ['--target', 'another project/skills'];
    ok('init', 'custom', 'history,grilling', '--apply', ...custom);
    assert.deepEqual(readdirSync(path.join(cwd, 'another project/skills')).sort(),
      ['.agent-engineering-suite.json', 'aes-grilling', 'aes-history']);
    ok('remove', 'grilling', '--apply', ...custom);
    assert.deepEqual(readdirSync(path.join(cwd, 'another project/skills')).sort(), ['.agent-engineering-suite.json', 'aes-history']);
    const full = ok('init', 'full', '--apply');
    assert.deepEqual(full.unchanged, ['spec-flow']);
    assert.equal(full.modules.length, 9);
    for (const {skill} of json(path.join(root, 'catalog.json')).modules) {
      assert.deepEqual(inventory(path.join(target, skill)), inventory(path.join(root, 'skills', skill)));
    }
    assert.deepEqual(ok('init', 'full', '--apply').modules, []);
    assert.equal(ok('doctor', '--require', 'spec-flow,history', '--json').ok, true);
    writeFileSync(path.join(target, 'aes-history/SKILL.md'), 'local edit');
    const drift = run('doctor', '--json');
    assert.equal(drift.status, 1);
    assert.equal(JSON.parse(drift.stdout).modules.find(m => m.id === 'history').status, 'modified');
    assert.equal(existsSync(path.join(home, '.agents')), false);
  });
});
