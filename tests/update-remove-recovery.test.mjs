import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {hash, inventory} from '../scripts/core.mjs';
import {diagnose, manage} from '../scripts/install-skills.mjs';

const receiptName = '.agent-engineering-suite.json';
const selection = ['grilling', 'history'];
const unrelated = 'spec-flow';

function setup(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'suite-update-remove-'));
  t.after(() => fs.rmSync(base, {recursive: true, force: true}));
  const target = path.join(base, 'skills');
  const options = {target, pluginCache: path.join(base, 'absent-cache'), apply: true};
  manage({...options, selection: [...selection, unrelated]});
  const receiptFile = path.join(target, receiptName);
  const prior = JSON.parse(fs.readFileSync(receiptFile, 'utf8'));
  for (const id of selection) {
    const record = prior.modules[id];
    const old = path.join(target, record.skill, 'SKILL.md');
    fs.appendFileSync(old, '\nSynthetic previous release fixture for ' + id + '.\n');
    record.files['SKILL.md'] = hash(fs.readFileSync(old));
    record.version = '0.0.1';
  }
  fs.writeFileSync(receiptFile, JSON.stringify(prior, null, 2) + '\n');
  const first = path.join(target, prior.modules.grilling.skill);
  const second = path.join(target, prior.modules.history.skill);
  const spared = path.join(target, prior.modules[unrelated].skill);
  return {options, target, receiptFile, first, second, spared};
}

function snapshot({target, receiptFile, first, second, spared}) {
  const record = p => fs.existsSync(p) ? inventory(p) : null;
  return {entries: fs.readdirSync(target).sort(),
    untouched: record(spared), first: record(first), second: record(second),
    receipt: fs.existsSync(receiptFile) ? fs.readFileSync(receiptFile, 'utf8') : null};
}

function checkPreserved(fixture, before) {
  const after = snapshot(fixture);
  const changed = Object.keys(before).filter(key => !isDeepStrictEqual(after[key], before[key]));
  assert.deepEqual(changed, [], 'unexpected differences (files, entries or receipt bytes)');
}

function fault(t, boundaries) {
  let reached = false;
  const mocks = Object.entries(boundaries).map(([method, match]) => {
    const real = fs[method];
    return t.mock.method(fs, method, (...args) => {
      if (!reached && match(...args)) {
        reached = true;
        throw Object.assign(Error('synthetic I/O interruption'), {code: 'EIO'});
      }
      return real(...args);
    });
  });
  return () => {
    for (const stub of mocks) stub.mock.restore();
    assert.equal(reached, true, 'an actual operation inside the requested failure boundary must be hit');
  };
}

function verifyRetry(fixture, action) {
  const original = snapshot(fixture);
  assert.deepEqual(manage({...fixture.options, selection, action}).modules, selection);
  const after = snapshot(fixture);
  assert.deepEqual(after.untouched, original.untouched);
  assert.notEqual(after.receipt, original.receipt);
  const statuses = diagnose({...fixture.options, selection}, action === 'update' ? selection : []).modules;
  assert.deepEqual(statuses.map(x => x.status),
    action === 'update' ? ['installed', 'installed'] : ['not-installed', 'not-installed']);
}

for (const action of ['update', 'remove']) {
  test(action + ': failure on the second Skill preserves the exact pre-action files and receipt', t => {
    const fixture = setup(t), before = snapshot(fixture);
    const {second} = fixture;
    const restore = fault(t, {
      // Check the same live-destination failure boundary under both the old direct
      // implementation and a proposed directory-rename transaction.
      writeFileSync: pathname => action === 'update' && pathname === path.join(second, 'SKILL.md'),
      rmSync: pathname => action === 'remove' && pathname === second,
      renameSync: (from, to) => from === second || to === second
    });
    assert.throws(() => manage({...fixture.options, selection, action}), /synthetic I\/O interruption/);
    restore();
    checkPreserved(fixture, before);
    verifyRetry(fixture, action);
  });

  test(action + ': receipt commit failure preserves Skills, prior receipt and unrelated files', t => {
    const fixture = setup(t), before = snapshot(fixture);
    const restore = fault(t, {
      writeFileSync: file => file === fixture.receiptFile,
      renameSync: (_from, to) => to === fixture.receiptFile
    });
    assert.throws(() => manage({...fixture.options, selection, action}), /synthetic I\/O interruption/);
    restore();
    checkPreserved(fixture, before);
    verifyRetry(fixture, action);
  });

  test(action + ': a normal dry run and pre-existing user edit leave all bytes untouched', t => {
    const fixture = setup(t);
    const before = snapshot(fixture);
    const plan = manage({...fixture.options, selection, action, apply: false});
    assert.equal(plan.dryRun, true);
    assert.deepEqual(plan.modules, selection);
    checkPreserved(fixture, before);
    const userFile = path.join(fixture.second, 'LOCAL.md');
    fs.writeFileSync(userFile, 'Do not replace or remove this local note.\n');
    const withEdit = snapshot(fixture);
    assert.throws(() => manage({...fixture.options, selection, action}), /User edits protected/);
    checkPreserved(fixture, withEdit);
  });

  test(action + ': the normal operation still updates only selected managed Skills', t => {
    verifyRetry(setup(t), action);
  });
}

function recoveryDir(target) {
  const names = fs.readdirSync(target).filter(name => name.startsWith('.aes-managed-'));
  assert.equal(names.length, 1, 'previous bytes must remain available under the target');
  return path.join(target, names[0]);
}

for (const action of ['update', 'remove']) {
  test(action + ': keep a local edit or replacement and retain the untouched old Skill as a backup', t => {
    const fixture = setup(t), before = snapshot(fixture);
    const {options, first, second, target} = fixture;
    const userPath = path.join(first, 'LOCAL.md');
    const restore = fault(t, {
      renameSync: from => {
        if (from !== second) return false;
        if (action === 'remove') fs.mkdirSync(first); // A real replacement, not part of the operation.
        fs.writeFileSync(userPath, 'An edit made after the first Skill changed.\n', {flag: 'wx'});
        return true;
      }
    });
    assert.throws(() => manage({...options, selection, action}),
      /paths preserved: grilling.*Inspect with doctor/);
    restore();
    assert.equal(fs.readFileSync(userPath, 'utf8'), 'An edit made after the first Skill changed.\n');
    assert.deepEqual(inventory(second), before.second);
    const saved = recoveryDir(target);
    assert.deepEqual(inventory(path.join(saved, 'backup', 'aes-grilling')), before.first);
    assert.equal(fs.readFileSync(path.join(saved, 'previous-receipt.json'), 'utf8'), before.receipt);
    assert.equal(fs.readFileSync(fixture.receiptFile, 'utf8'), before.receipt);
    assert.throws(() => manage({...options, selection, action}), /User edits protected/);
    assert.equal(fs.readFileSync(userPath, 'utf8'), 'An edit made after the first Skill changed.\n');
  });
}

test('an unrecognized receipt after a failed swap preserves original backups without undoing unknown state', t => {
  const fixture = setup(t), before = snapshot(fixture);
  const {options, target, receiptFile} = fixture;
  const other = '{"ownerChangedReceipt":true}\n';
  const restore = fault(t, {
    renameSync: (_from, to) => {
      if (to !== receiptFile) return false;
      fs.writeFileSync(receiptFile, other);
      return true;
    }
  });
  assert.throws(() => manage({...options, selection, action: 'update'}), /receipt state unknown/);
  restore();
  assert.equal(fs.readFileSync(receiptFile, 'utf8'), other);
  const backup = path.join(recoveryDir(target), 'backup');
  assert.deepEqual(inventory(path.join(backup, 'aes-grilling')), before.first);
  assert.deepEqual(inventory(path.join(backup, 'aes-history')), before.second);
});

test('a lost receipt-swap acknowledgement never rolls back a confirmed committed update', t => {
  const fixture = setup(t), before = snapshot(fixture);
  const {options, receiptFile} = fixture;
  const originalRename = fs.renameSync;
  const restore = fault(t, {
    renameSync: (from, to) => {
      if (to !== receiptFile) return false;
      originalRename(from, to);
      return true;
    }
  });
  const result = manage({...options, selection, action: 'update'});
  restore();
  assert.match(result.recoveryWarning, /committed.*verified after an I\/O error/);
  assert.notEqual(snapshot(fixture).receipt, before.receipt);
  assert.equal(diagnose({...options, selection}, selection).ok, true);
  assert.deepEqual(snapshot(fixture).entries, before.entries);
});

test('removal stays committed if pruning the private backup directory fails', t => {
  const fixture = setup(t), before = snapshot(fixture);
  const {options, target} = fixture;
  const restore = fault(t, {
    rmSync: file => path.dirname(file) === target && path.basename(file).startsWith('.aes-managed-')
  });
  const result = manage({...options, selection, action: 'remove'});
  restore();
  assert.match(result.recoveryWarning, /Cleanup incomplete/);
  const after = snapshot(fixture);
  assert.notEqual(after.receipt, before.receipt);
  assert.equal(after.first, null);
  assert.equal(after.second, null);
  assert.deepEqual(after.untouched, before.untouched);
  const backup = path.join(recoveryDir(target), 'backup');
  assert.deepEqual(inventory(path.join(backup, 'aes-grilling')), before.first);
  assert.deepEqual(inventory(path.join(backup, 'aes-history')), before.second);
});

for (const action of ['update', 'remove']) {
  for (const boundary of ['before-commit', 'after-commit']) {
    test(action + ': real SIGKILL ' + boundary + ' leaves inspectable receipt evidence',
      {skip: process.platform === 'win32'}, t => {
      const fixture = setup(t), before = snapshot(fixture);
      const {options, target, receiptFile, first} = fixture;
      const moduleUrl = new URL('../scripts/install-skills.mjs', import.meta.url).href;
      const script = `
        import fs from 'node:fs';
        import {manage} from ${JSON.stringify(moduleUrl)};
        const {options, action, boundary, receiptFile, first} = JSON.parse(process.argv[1]);
        const rename = fs.renameSync;
        fs.renameSync = (from, to) => {
          rename(from, to);
          if ((boundary === 'before-commit' && from === first) ||
              (boundary === 'after-commit' && to === receiptFile)) process.kill(process.pid, 'SIGKILL');
        };
        manage({...options, selection: ['grilling','history'], action});
      `;
      const child = spawnSync(process.execPath, ['--input-type=module', '-e', script,
        JSON.stringify({options, action, boundary, receiptFile, first})], {encoding: 'utf8', timeout: 10000});
      assert.equal(child.signal, 'SIGKILL', child.stderr);
      const saved = recoveryDir(target);
      const after = snapshot(fixture);
      assert.deepEqual(inventory(path.join(saved, 'backup', 'aes-grilling')), before.first);
      assert.equal(fs.readFileSync(path.join(saved, 'previous-receipt.json'), 'utf8'), before.receipt);
      assert.equal(after.receipt === before.receipt, boundary === 'before-commit');
      const expected = boundary === 'before-commit' ? 'previous-receipt-live' : 'committed-cleanup-pending';
      const report = diagnose(options);
      assert.equal(report.ok, false);
      assert.deepEqual(report.recovery, [{directory: path.basename(saved), state: expected}]);
      const cli = fileURLToPath(new URL('../bin/agent-engineering-suite.mjs', import.meta.url));
      const args = ['doctor', '--target', target, '--plugin-cache', options.pluginCache];
      const jsonResult = spawnSync(process.execPath, [cli, ...args, '--json'], {encoding: 'utf8'});
      assert.equal(jsonResult.status, 1, jsonResult.stderr);
      assert.deepEqual(JSON.parse(jsonResult.stdout).recovery, report.recovery);
      const human = spawnSync(process.execPath, [cli, ...args], {encoding: 'utf8'});
      assert.equal(human.status, 1);
      assert.match(human.stdout, new RegExp(expected));
      assert.doesNotMatch(human.stdout, /Preview \/|npx @fundlix\/suite/);
      // A new unrelated apply cannot silently compound or erase unknown recovery state.
      assert.throws(() => manage({...options, selection: ['workflow']}), /Unresolved managed recovery/);
      assert.deepEqual(snapshot(fixture), after);
    });
  }
}

test('doctor reports an unknown recovery without following or removing unsafe artifacts', t => {
  const fixture = setup(t);
  const {options, target, receiptFile} = fixture;
  const saved = fs.mkdtempSync(path.join(target, '.aes-managed-'));
  fs.writeFileSync(path.join(saved, 'previous-receipt.json'), fs.readFileSync(receiptFile));
  // Incomplete preparatory artifacts are not evidence of a committed change.
  const before = snapshot(fixture);
  const report = diagnose(options);
  assert.equal(report.ok, false);
  assert.deepEqual(report.recovery, [{directory: path.basename(saved), state: 'unknown'}]);
  assert.deepEqual(snapshot(fixture), before);
});

test('doctor reports unknown after a committed receipt no longer matches the retained proposal', t => {
  const fixture = setup(t);
  const {options, target, receiptFile} = fixture;
  const save = fault(t, {
    rmSync: file => path.dirname(file) === target && path.basename(file).startsWith('.aes-managed-')
  });
  manage({...options, selection, action: 'remove'});
  save();
  const saved = recoveryDir(target);
  fs.appendFileSync(receiptFile, '\n'); // Semantically same JSON, different exact receipt bytes.
  const before = snapshot(fixture);
  assert.deepEqual(diagnose(options).recovery, [{directory: path.basename(saved), state: 'unknown'}]);
  assert.deepEqual(snapshot(fixture), before);
});

test('doctor does not follow a symlink masquerading as a managed recovery snapshot',
  {skip: process.platform === 'win32'}, t => {
  const fixture = setup(t);
  const {options, target, receiptFile} = fixture;
  const saved = fs.mkdtempSync(path.join(target, '.aes-managed-'));
  fs.symlinkSync(receiptFile, path.join(saved, 'previous-receipt.json'));
  const before = snapshot(fixture);
  assert.deepEqual(diagnose(options).recovery, [{directory: path.basename(saved), state: 'unknown'}]);
  assert.equal(fs.lstatSync(path.join(saved, 'previous-receipt.json')).isSymbolicLink(), true);
  assert.deepEqual(snapshot(fixture), before);
});
