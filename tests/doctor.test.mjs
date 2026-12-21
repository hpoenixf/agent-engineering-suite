import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {appendFileSync, existsSync, mkdtempSync, realpathSync, rmSync, symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {hash, inventory, json, root, write} from '../scripts/core.mjs';

const cli = join(root, 'bin/agent-engineering-suite.mjs');

function fixture(t) {
  const cwd = mkdtempSync(join(realpathSync(tmpdir()), 'suite health-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const target = join(cwd, '.agents/skills');
  const receipt = join(target, '.agent-engineering-suite.json');
  const home = join(cwd, 'isolated-home');
  const env = {...process.env, HOME: home, USERPROFILE: home};
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], {cwd, encoding: 'utf8', timeout: 5000, env});
  function ok(...args) {
    const result = run(...args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  }
  function check(status, ...args) {
    const before = inventory(cwd);
    const result = run('doctor', '--json', ...args);
    assert.equal(result.status, status, result.stderr || result.stdout);
    const report = JSON.parse(result.stdout);
    assert.equal(report.ok, status === 0);
    assert.deepEqual(inventory(cwd), before);
    return report;
  }
  return {cwd, target, receipt, run, ok, check};
}

const state = (report, id) => report.modules.find(m => m.id === id).status;

test('a CLI-only project stays clean and only explicitly required Skills must be present', t => {
  const {target, run, ok, check} = fixture(t);
  assert.match(ok('--help'), /doctor/);
  assert.match(ok('doctor', '--help'), /--require/);
  assert.match(ok('doctor'), /init starter/);
  assert.equal(state(check(0), 'spec-flow'), 'not-installed');
  assert.equal(state(check(1, '--require', 'spec-flow'), 'spec-flow'), 'missing');
  assert.equal(existsSync(target), false);
  for (const args of [['--apply'], ['--require', 'histori'], ['--require', 'history,'], ['full']]) {
    assert.equal(run('doctor', ...args).status, 1);
  }
  assert.equal(existsSync(target), false);
  ok('init', 'starter', '--apply');
  assert.equal(state(check(0, '--require', 'spec-flow'), 'spec-flow'), 'installed');
  assert.equal(state(check(1, '--require', 'spec-flow,history'), 'history'), 'missing');
  ok('init', 'custom', 'history', '--apply');
  const report = check(0, '--require', 'spec-flow,history');
  assert.equal(report.modules.length, 10);
  assert.equal(state(report, 'history'), 'installed');
  assert.equal(state(report, 'workflow'), 'not-installed');
  assert.equal(report.version, json(join(root, 'package.json')).version);
  assert.equal(report.node, process.version);
});

test('one read reports all changed, missing and unmanaged Skills without modifying them', t => {
  const {target, ok, check} = fixture(t);
  ok('init', 'custom', 'history,grilling,workflow', '--apply');
  appendFileSync(join(target, 'aes-history/SKILL.md'), 'user edits');
  rmSync(join(target, 'aes-grilling'), {recursive: true});
  write(join(target, 'aes-code-review/SKILL.md'), 'unmanaged');
  const report = check(1);
  assert.equal(state(report, 'history'), 'modified');
  assert.equal(state(report, 'grilling'), 'missing');
  assert.equal(state(report, 'code-review'), 'unmanaged');
  assert.equal(state(report, 'workflow'), 'installed');
});

test('older pristine copies can update, local changes are never presented as safe updates', t => {
  const {target, receipt, ok, check} = fixture(t);
  ok('init', 'custom', 'history', '--apply');
  const old = json(receipt);
  old.modules.history.version = '0.0.1';
  write(join(target, 'aes-history/SKILL.md'), 'old content');
  old.modules.history.files['SKILL.md'] = hash('old content');
  write(receipt, JSON.stringify(old));
  assert.equal(state(check(1), 'history'), 'outdated');
  ok('update', 'history', '--apply');
  assert.equal(state(check(0), 'history'), 'installed');
  appendFileSync(join(target, 'aes-history/SKILL.md'), 'edited');
  assert.equal(state(check(1), 'history'), 'modified');
});

test('alternate destinations and cache or standalone overlaps are diagnosed in the same scopes as init', t => {
  const {cwd, ok, check} = fixture(t);
  const options = ['--target', 'local skills', '--plugin-cache', 'cache', '--other-skill-root', 'shared'];
  assert.doesNotMatch(ok('doctor', ...options), /--apply/);
  ok('init', 'custom', 'history,workflow', ...options, '--apply');
  assert.equal(state(check(0, ...options), 'history'), 'installed');
  write(join(cwd, 'cache/plugin/1/skills/aes-history/SKILL.md'), '---\nname: aes-history\n---\n');
  write(join(cwd, 'shared/aes-workflow/SKILL.md'), 'duplicate');
  const report = check(1, ...options);
  assert.equal(state(report, 'history'), 'conflict');
  assert.equal(state(report, 'workflow'), 'conflict');
  assert.equal(check(0).ok, true);
});

test('damaged receipts and links stop doctor safely, including in JSON mode', t => {
  const {target, receipt, run, ok, check} = fixture(t);
  ok('init', 'starter', '--apply');
  const original = json(receipt);
  const unexpected = structuredClone(original);
  unexpected.modules.unknown = {skill: 'aes-unknown', files: {}, version: '0.1.0'};
  write(receipt, JSON.stringify(unexpected));
  assert.match(check(1).error, /receipt/);
  for (const bad of ['{', '{"format":1,"modules":[]}', '{"format":1,"modules":{"spec-flow":null}}']) {
    write(receipt, bad);
    const failure = check(1);
    assert.match(JSON.stringify(failure), /receipt/i);
  }
  write(receipt, JSON.stringify(original));
  const link = join(target, 'aes-spec-flow/extra');
  symlinkSync(target, link, process.platform === 'win32' ? 'junction' : 'dir');
  const result = run('doctor', '--json');
  assert.equal(result.status, 1);
  assert.equal(state(JSON.parse(result.stdout), 'spec-flow'), 'unsafe');
});

test('history commands operate in the consuming project without activating any Skill', t => {
  const {cwd, run, ok} = fixture(t);
  assert.match(ok('--help'), /history/);
  assert.match(ok('history', '--help'), /@fundlix\/suite history .*search/);
  assert.equal(JSON.parse(ok('history', 'init')).written.length, 5);
  assert.equal(JSON.parse(ok('history', 'init')).written.length, 0);
  const args = ['history', 'candidate', '--task', 'Keep a record', '--summary', 'Pending review', '--source-id', 'review:3'];
  assert.equal(JSON.parse(ok(...args)).status, 'written');
  assert.equal(JSON.parse(ok(...args)).status, 'deduplicated');
  assert.equal(JSON.parse(ok('history', 'search', '--query', 'Pending review')).total, 0);
  assert.equal(JSON.parse(ok('history', 'validate')).status, 'valid');
  appendFileSync(join(cwd, 'docs/history/README.md'), '[Broken](missing.md)');
  assert.equal(run('history', 'validate').status, 1);
  assert.equal(existsSync(join(cwd, '.agents')), false);
});
