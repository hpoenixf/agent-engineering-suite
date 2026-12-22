import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {diagnose, manage} from '../scripts/install-skills.mjs';

const receiptName = '.agent-engineering-suite.json';
const selections = ['grilling', 'history'];

function project(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'suite-install-failure-'));
  t.after(() => fs.rmSync(directory, {recursive: true, force: true}));
  const target = path.join(directory, 'project-skills');
  const options = {target, pluginCache: path.join(directory, 'no-cache'), apply: true, keepExisting: true};
  return {options, target, receipt: path.join(target, receiptName)};
}

test('new install writes nothing if staging the second skill fails; retry succeeds', t => {
  const {options, target} = project(t);
  const write = fs.writeFileSync;
  const stub = t.mock.method(fs, 'writeFileSync', (filename, ...args) => {
    if (String(filename).includes(path.join('aes-history', 'SKILL.md'))) throw Error('fixture write failure');
    return write(filename, ...args);
  });
  assert.throws(() => manage({...options, selection: selections}), /fixture write failure/);
  stub.mock.restore();
  assert.equal(fs.existsSync(target), false);
  assert.deepEqual(manage({...options, selection: selections}).modules, selections);
  assert.equal(diagnose({...options, selection: selections}, selections).ok, true);
  assert.deepEqual(manage({...options, selection: selections}).unchanged, selections);
});

test('a failed receipt replacement keeps the previous receipt and removes only new unchanged skills', t => {
  const {options, target, receipt} = project(t);
  manage({...options, selection: ['spec-flow']});
  const before = fs.readFileSync(receipt);
  const rename = fs.renameSync;
  const stub = t.mock.method(fs, 'renameSync', (from, to) => {
    if (to === receipt) throw Error('fixture receipt failure');
    return rename(from, to);
  });
  assert.throws(() => manage({...options, selection: ['spec-flow', ...selections]}), /fixture receipt failure/);
  stub.mock.restore();
  assert.deepEqual(fs.readFileSync(receipt), before);
  assert.deepEqual(fs.readdirSync(target).sort(), [receiptName, 'aes-spec-flow']);
  assert.deepEqual(manage({...options, selection: ['spec-flow', ...selections]}).modules, selections);
  assert.equal(diagnose({...options, selection: selections}, selections).ok, true);
});

test('a failure after one skill became visible never removes a local edit', t => {
  const {options, target, receipt} = project(t);
  const grilling = path.join(target, 'aes-grilling', 'SKILL.md');
  const rename = fs.renameSync;
  const stub = t.mock.method(fs, 'renameSync', (from, to) => {
    if (to === path.join(target, 'aes-history')) {
      fs.writeFileSync(grilling, 'local edit');
      throw Error('fixture placement failure');
    }
    return rename(from, to);
  });
  assert.throws(() => manage({...options, selection: selections}), /fixture placement failure.*preserved: grilling/s);
  stub.mock.restore();
  assert.equal(fs.readFileSync(grilling, 'utf8'), 'local edit');
  assert.equal(fs.existsSync(receipt), false);
  assert.equal(fs.existsSync(path.join(target, 'aes-history')), false);
  assert.equal(diagnose({...options, selection: selections}, selections).modules[0].status, 'unmanaged');
  assert.throws(() => manage({...options, selection: selections}), /Refuse overwrite/i);
});

test('an existing writable target installs without write access to its parent', t => {
  if (process.platform === 'win32' || process.getuid?.() === 0) {
    t.skip('requires an unprivileged POSIX user for an actual permissions check');
    return;
  }
  const {options, target} = project(t);
  const parent = path.dirname(target);
  fs.mkdirSync(target);
  const mode = fs.statSync(parent).mode & 0o777;
  try {
    fs.chmodSync(parent, 0o555);
    assert.throws(() => fs.mkdirSync(path.join(parent, 'permission-probe')), {code: 'EACCES'});
    assert.deepEqual(manage({...options, selection: selections}).modules, selections);
    assert.equal(diagnose({...options, selection: selections}, selections).ok, true);
  } finally {
    fs.chmodSync(parent, mode);
  }
});

test('skill and receipt renames stay below an existing target treated as a mount point', t => {
  const {options, target} = project(t);
  fs.mkdirSync(target);
  const rename = fs.renameSync;
  const published = [];
  // Simulate the device boundary, not a successful rename: crossing it must fail with EXDEV.
  t.mock.method(fs, 'renameSync', (from, to) => {
    if (path.dirname(to) === target) {
      const stage = path.dirname(from);
      if (path.dirname(stage) !== target) throw Object.assign(Error('cross-device rename'), {code: 'EXDEV'});
      assert.match(path.basename(stage), /^\.aes-install-/);
      published.push(path.basename(to));
    }
    return rename(from, to);
  });
  manage({...options, selection: selections});
  assert.deepEqual(published, ['aes-grilling', 'aes-history', receiptName]);
  assert.deepEqual(fs.readdirSync(target).sort(), published.slice().sort());
  assert.equal(diagnose({...options, selection: selections}, selections).ok, true);
});
