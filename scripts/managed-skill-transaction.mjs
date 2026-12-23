import fs from 'node:fs';
import path from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {files, noSymlink, rel, write} from './core.mjs';

const stat = file => fs.lstatSync(file, {throwIfNoEntry: false});
const sameDir = (a, b) => a?.isDirectory() && b?.isDirectory() && a.dev === b.dev && a.ino === b.ino;
function ensure(ok, message) {
  if (!ok) throw Error(message);
}

function restore(entry, checkManaged) {
  const {plan, original, before, backup, prepared, replacement} = entry;
  const saved = stat(backup);
  if (!saved) {
    ensure(sameDir(stat(plan.dest), before), 'Original Skill not found at either path');
    return; // The first rename never took place.
  }
  ensure(sameDir(saved, before), 'Backup was replaced');
  checkManaged(backup, original);
  const visible = stat(plan.dest);
  if (visible) {
    ensure(sameDir(visible, replacement), 'An unexpected directory occupies the Skill path');
    checkManaged(plan.dest, plan);
    ensure(!stat(prepared), 'Replacement staging destination changed');
    fs.renameSync(plan.dest, prepared); // Keep the new copy until the old one is restored.
  }
  ensure(!stat(plan.dest), 'Skill destination changed during recovery');
  fs.renameSync(backup, plan.dest);
}

// Read only exact, regular receipt snapshots; never follow links into recovery data.
function optionalReceipt(file) {
  noSymlink(file);
  const entry = stat(file);
  if (!entry) return null;
  ensure(entry.isFile() && entry.nlink === 1, 'Unsafe recovery receipt');
  return fs.readFileSync(file);
}

export function inspectManagedRecovery(target) {
  noSymlink(target);
  if (!stat(target)) return [];
  return fs.readdirSync(target, {withFileTypes: true})
    .filter(entry => entry.name.startsWith('.aes-managed-'))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(entry => {
      const directory = path.join(target, entry.name);
      let state = 'unknown';
      try {
        noSymlink(directory);
        ensure(entry.isDirectory(), 'Unsafe recovery directory');
        const live = optionalReceipt(path.join(target, '.agent-engineering-suite.json'));
        const previous = optionalReceipt(path.join(directory, 'previous-receipt.json'));
        const pending = optionalReceipt(path.join(directory, 'next-receipt.json'));
        const proposed = optionalReceipt(path.join(directory, 'proposed-receipt.json'));
        if (live && previous && proposed) {
          if (pending && pending.equals(proposed) && live.equals(previous)) state = 'previous-receipt-live';
          else if (!pending && live.equals(proposed)) state = 'committed-cleanup-pending';
        }
      } catch { /* Treat unknown or unsafe artifacts as evidence to preserve. */ }
      return {directory: entry.name, state};
    });
}

// Process-local failure recovery, not a global atomic transaction. Keep the old
// directories physically intact until the staged receipt has been committed.
export function applyManagedChanges(context, plans, action, {checkManaged, rejectHardlink}) {
  const {target, receiptPath, prior, catalog} = context;
  function readReceipt() {
    noSymlink(receiptPath);
    rejectHardlink(receiptPath);
    return fs.readFileSync(receiptPath);
  }
  const previous = readReceipt();
  ensure(isDeepStrictEqual(JSON.parse(previous), prior), 'Install receipt changed during planning');
  const next = {format: 1, modules: {...prior.modules}};
  const entries = plans.map(plan => {
    const before = stat(plan.dest);
    ensure(before?.isDirectory(), 'Managed directory changed: ' + plan.skill);
    return {plan, before, original: prior.modules[plan.id]};
  });
  noSymlink(target);
  const staging = fs.mkdtempSync(path.join(target, '.aes-managed-'));
  const location = 'recovery directory under the target: ' + path.basename(staging);
  const moved = [];
  const nextReceipt = path.join(staging, 'next-receipt.json');
  let nextBytes, failure, warning, commitStarted = false, preserve = false;
  try {
    fs.mkdirSync(path.join(staging, 'backup'));
    fs.writeFileSync(path.join(staging, 'previous-receipt.json'), previous, {flag: 'wx', mode: 0o600});
    for (const entry of entries) {
      const {plan} = entry;
      entry.backup = path.join(staging, 'backup', plan.skill);
      entry.prepared = path.join(staging, 'prepared', plan.skill);
      if (action === 'remove') {
        delete next.modules[plan.id];
      } else {
        for (const file of files(plan.source))
          write(path.join(entry.prepared, rel(plan.source, file)), fs.readFileSync(file));
        checkManaged(entry.prepared, plan);
        entry.replacement = stat(entry.prepared);
        next.modules[plan.id] = {skill: plan.skill, version: catalog.version, files: plan.files};
      }
    }
    nextBytes = Buffer.from(JSON.stringify(next, null, 2) + '\n');
    fs.writeFileSync(nextReceipt, nextBytes, {flag: 'wx', mode: 0o600});
    // Keep the proposed bytes after the atomic receipt rename for read-only recovery diagnosis.
    fs.writeFileSync(path.join(staging, 'proposed-receipt.json'), nextBytes, {flag: 'wx', mode: 0o600});
    ensure(readReceipt().equals(previous), 'Install receipt changed before applying');
    for (const entry of entries) {
      const {plan, before, original, backup, prepared} = entry;
      noSymlink(plan.dest);
      ensure(sameDir(stat(plan.dest), before), 'Managed directory changed: ' + plan.skill);
      checkManaged(plan.dest, original);
      moved.push(entry);
      fs.renameSync(plan.dest, backup); // Do not unlink a managed original during apply.
      if (action === 'update') {
        ensure(!stat(plan.dest), 'Skill destination changed: ' + plan.skill);
        fs.renameSync(prepared, plan.dest);
      }
    }
    ensure(readReceipt().equals(previous), 'Install receipt changed before committing');
    commitStarted = true;
    fs.renameSync(nextReceipt, receiptPath);
  } catch (error) {
    // If the commit acknowledgment was lost, never roll back from an unknown
    // receipt state. Read back the exact live bytes and staged file once.
    let state = 'previous';
    if (commitStarted) {
      state = 'unknown';
      try {
        const live = readReceipt();
        const pending = stat(nextReceipt);
        if (!pending && live.equals(nextBytes)) state = 'committed';
        else if (pending && live.equals(previous)) state = 'previous';
      } catch { /* Preserve the backups instead of guessing. */ }
    }
    if (state === 'committed') {
      warning = 'Apply committed; the receipt was verified after an I/O error.';
    } else if (state === 'unknown') {
      preserve = true;
      failure = Error(error.message + '; receipt state unknown; keep ' + location + '. Inspect with doctor before retrying.', {cause: error});
    } else {
      const kept = [];
      for (const entry of moved.reverse()) {
        try { restore(entry, checkManaged); }
        catch { kept.push(entry.plan.id); }
      }
      preserve = kept.length > 0;
      failure = preserve
        ? Error(error.message + '; paths preserved: ' + kept.join(', ') + '; keep ' + location + '. Inspect with doctor before retrying.', {cause: error})
        : error;
    }
  }
  if (!preserve) {
    try { fs.rmSync(staging, {recursive: true, force: true}); }
    catch {
      const note = 'Cleanup incomplete; keep ' + location + '.';
      if (failure) failure = Error(failure.message + '; ' + note, {cause: failure});
      else warning = [warning, note].filter(Boolean).join(' ');
    }
  }
  if (failure) throw failure;
  return warning;
}
