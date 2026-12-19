import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {inventory, json, root, write} from '../scripts/core.mjs';

const cli = join(root, 'bin/agent-engineering-suite.mjs');
const {modules} = json(join(root, 'catalog.json'));

function project(t) {
  const cwd = mkdtempSync(join(realpathSync(tmpdir()), 'suite project-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const target = join(cwd, '.agents/skills');
  const home = join(cwd, 'test-home');
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], {
    cwd, encoding: 'utf8', timeout: 5000, env: {...process.env, HOME: home, USERPROFILE: home},
  });
  function ok(...args) {
    const result = run(...args);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  function fails(args, pattern) {
    const before = inventory(cwd);
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, pattern);
    assert.deepEqual(inventory(cwd), before);
  }
  return {cwd, target, home, run, ok, fails};
}

test('no arguments or --dry-run plan just one starter skill without creating a directory', t => {
  const {run, ok, target} = project(t);
  for (const args of [[], ['--dry-run'], ['starter']]) {
    const plan = ok('init', ...args);
    assert.equal(plan.dryRun, true);
    assert.deepEqual(plan.modules, ['spec-flow']);
    assert.equal(plan.target, target);
  }
  assert.equal(existsSync(target), false);
  assert.match(run('--help').stdout, /init/);
  const help = run('init', '--help').stdout;
  for (const id of ['starter', 'custom', 'full', ...modules.map(m => m.id)]) assert.ok(help.includes(id), id);
});

test('starter can expand to custom then full without overwriting or silently pruning', t => {
  const {ok, target} = project(t);
  assert.deepEqual(ok('init', '--apply').modules, ['spec-flow']);
  assert.deepEqual(readdirSync(target).sort(), ['.agent-engineering-suite.json', 'aes-spec-flow']);
  const added = ok('init', 'custom', 'spec-flow', 'history', '--apply');
  assert.deepEqual(added.modules, ['history']);
  assert.deepEqual(added.unchanged, ['spec-flow']);
  assert.equal(ok('init', 'full', '--apply').modules.length, modules.length - 2);
  const before = inventory(target);
  assert.deepEqual(ok('init', 'starter', '--apply').modules, []);
  assert.deepEqual(inventory(target), before);
  const receipt = json(join(target, '.agent-engineering-suite.json'));
  for (const {id, skill} of modules) {
    const expected = inventory(join(root, 'skills', skill));
    assert.deepEqual(inventory(join(target, skill)), expected);
    assert.deepEqual(receipt.modules[id].files, expected);
  }
});

test('custom is independent, accepts comma lists and supports explicit update and removal', t => {
  const {cwd, ok, target} = project(t);
  const folder = join(cwd, 'other folder');
  const options = ['--target', folder, '--apply'];
  ok('init', 'custom', 'history,code-review', ...options);
  assert.deepEqual(readdirSync(folder).sort(), ['.agent-engineering-suite.json', 'aes-code-review', 'aes-history']);
  assert.equal(existsSync(target), false);
  ok('update', 'history', ...options);
  assert.equal(ok('remove', 'history', '--target', folder).dryRun, true);
  assert.ok(existsSync(join(folder, 'aes-history')));
  ok('remove', 'history', ...options);
  assert.deepEqual(readdirSync(folder).sort(), ['.agent-engineering-suite.json', 'aes-code-review']);
});

test('invalid choices and missing or conflicting arguments never mean install everything', t => {
  const {fails, target} = project(t);
  for (const args of [['custom'], ['custom', 'history,'], ['custom', 'history', 'all'],
    ['custom', 'history', 'history'], ['starter', 'grilling'], ['full', 'history'],
    ['all'], ['custom', 'history', 'histori'], ['--dry-run'], ['--target'], ['--typo']]) {
    fails(['init', ...args, '--apply'], /module|mode|option|argument|--|custom/i);
  }
  for (const verb of ['update', 'remove']) fails([verb, '--apply'], /module/i);
  assert.equal(existsSync(target), false);
});

test('preflight validates the entire selection, including caches, other roots and local edits', t => {
  const {target, home, cwd, fails, ok} = project(t);
  const args = ['init', 'custom', 'spec-flow,history', '--apply'];
  const cache = join(home, '.codex/plugins/cache/market/plugin/1/skills/aes-history');
  write(join(cache, 'SKILL.md'), '---\nname: aes-history\n---\n');
  fails(args, /collision/);
  assert.equal(existsSync(target), false);
  const other = join(cwd, 'other');
  mkdirSync(join(other, 'aes-history'), {recursive:true});
  const bypass = ['--plugin-cache', join(cwd, 'custom-cache')];
  fails([...args, ...bypass, '--other-skill-root', other], /collision/);
  assert.equal(existsSync(target), false);
  write(join(target, 'aes-history/SKILL.md'), 'my own file');
  fails([...args, ...bypass], /overwrite|unmanaged/i);
  ok('init', 'starter', '--apply');
  appendFileSync(join(target, 'aes-spec-flow/SKILL.md'), 'my change');
  fails(['init', 'custom', 'grilling,spec-flow', '--apply'], /User edits/);
  assert.equal(existsSync(join(target, 'aes-grilling')), false);
});

test('legacy standalone commands require an explicit module for whole-suite writes', t => {
  const {cwd, target, home} = project(t);
  const run = (...args) => spawnSync(process.execPath, [join(root, 'scripts/install-skills.mjs'),
    '--target', target, '--plugin-cache', join(cwd, 'empty-cache'), '--apply', ...args], {
    cwd, encoding: 'utf8', env: {...process.env, HOME: home, USERPROFILE: home},
  });
  assert.equal(run().status, 1);
  assert.equal(existsSync(target), false);
  const standalone = run('--module', 'history');
  assert.equal(standalone.status, 0, standalone.stderr);
  assert.deepEqual(JSON.parse(standalone.stdout).modules, ['history']);
});
