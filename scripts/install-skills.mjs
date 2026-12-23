import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {isDeepStrictEqual, parseArgs} from 'node:util';
import {isMain, root, selected, files, inventory, json, write, rel, inside, noSymlink} from './core.mjs';
import {applyManagedChanges, inspectManagedRecovery} from './managed-skill-transaction.mjs';

function rejectHardlink(p) {
  const stat = fs.lstatSync(p, {throwIfNoEntry: false});
  if (stat?.isFile() && stat.nlink > 1) throw Error('Hardlinked managed file refused: ' + p);
}

function cacheSkills(cache, depth = 0) {
  if (!fs.existsSync(cache) || depth > 6) return [];
  const result = [];
  for (const e of fs.readdirSync(cache, {withFileTypes: true})) {
    if (e.isSymbolicLink()) continue;
    const p = path.join(cache, e.name);
    if (e.isDirectory()) result.push(...cacheSkills(p, depth + 1));
    else if (e.name === 'SKILL.md') {
      const match = fs.readFileSync(p, 'utf8').match(/^name:\s*([^\r\n]+)/m);
      if (match) result.push(match[1].replaceAll('"', ''));
    }
  }
  return result;
}

function discoveryRoots(target, otherSkillRoots) {
  const roots = new Set([path.join(os.homedir(), '.agents/skills'), ...otherSkillRoots.map(p => path.resolve(p))]);
  let ancestor = path.dirname(target);
  while (true) {
    roots.add(path.join(ancestor, '.agents/skills'));
    const parent = path.dirname(ancestor);
    if (parent === ancestor) break;
    ancestor = parent;
  }
  roots.delete(target);
  return roots;
}

function localEdits(message) {
  return Object.assign(Error(message), {code: 'LOCAL_EDITS'});
}

function checkManaged(dest, old) {
  const expectedDirs = new Set();
  for (const f of Object.keys(old.files)) {
    let dir = path.posix.dirname(f);
    while (dir !== '.') {
      expectedDirs.add(dir);
      dir = path.posix.dirname(dir);
    }
  }
  function checkDirs(dir) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      if (!entry.isDirectory()) continue;
      const p = path.join(dir, entry.name);
      if (!expectedDirs.has(rel(dest, p))) throw localEdits('Unknown directory protected: ' + rel(dest, p));
      checkDirs(p);
    }
  }
  checkDirs(dest);
  for (const file of files(dest)) rejectHardlink(file);
  if (!isDeepStrictEqual(inventory(dest), old.files)) throw localEdits('User edits protected: ' + old.skill);
}

function installation({target, selection = 'all', pluginCache = path.join(os.homedir(), '.codex/plugins/cache'), otherSkillRoots = []}) {
  if (!target) throw Error('An explicit --target skill directory is required');
  target = path.resolve(target);
  const sourceRoot = path.join(root, 'skills');
  if (target === root || root.startsWith(target + path.sep) ||
      target === sourceRoot || target.startsWith(sourceRoot + path.sep)) throw Error('Refuse source installation target');
  noSymlink(target);
  const {catalog, modules} = selected(selection);
  const receiptPath = path.join(target, '.agent-engineering-suite.json');
  noSymlink(receiptPath);
  rejectHardlink(receiptPath);
  let prior;
  try {
    prior = fs.existsSync(receiptPath) ? json(receiptPath) : {format: 1, modules: {}};
  } catch (error) {
    if (error instanceof SyntaxError) throw Error('Invalid install receipt JSON');
    throw error;
  }
  if (prior?.format !== 1 || !prior.modules || typeof prior.modules !== 'object' ||
      Array.isArray(prior.modules)) throw Error('Invalid install receipt');
  for (const [id, record] of Object.entries(prior.modules)) {
    const known = catalog.modules.find(module => module.id === id);
    if (!known || record?.skill !== known.skill || typeof record.version !== 'string' ||
        !record.files || typeof record.files !== 'object' || Array.isArray(record.files) ||
        !Object.hasOwn(record.files, 'SKILL.md')) throw Error('Invalid module receipt: ' + id);
    for (const [name, digest] of Object.entries(record.files)) {
      inside(path.join(target, known.skill), name);
      if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest)) throw Error('Invalid module receipt: ' + id);
    }
  }
  return {target, catalog, modules, receiptPath, prior, sourceRoot,
    cached: cacheSkills(pluginCache), roots: discoveryRoots(target, otherSkillRoots)};
}

function collision({roots, cached}, skill) {
  for (const scope of roots) {
    const candidate = path.join(scope, skill);
    if (fs.lstatSync(candidate, {throwIfNoEntry: false})) return 'Other standalone discovery scope collision: ' + candidate;
  }
  if (cached.includes(skill)) return 'Plugin/standalone collision (cached; active state unknown): ' + skill;
}

function inspectModule(context, {id, skill}, required) {
  const {target, prior, sourceRoot} = context;
  const dest = path.join(target, skill);
  const old = prior.modules[id];
  try {
    noSymlink(dest);
    const exists = fs.existsSync(dest);
    if (!exists && !old && !required) return {status: 'not-installed'};
    const conflict = collision(context, skill);
    if (conflict) return {status: 'conflict', reason: conflict};
    if (!exists) return {status: 'missing', reason: old ? 'Missing from disk' : 'Required by this check'};
    if (!old) return {status: 'unmanaged', reason: 'No matching install receipt'};
    checkManaged(dest, old);
    const current = isDeepStrictEqual(inventory(path.join(sourceRoot, skill)), old.files);
    return {status: current ? 'installed' : 'outdated', version: old.version};
  } catch (error) {
    return {status: error.code === 'LOCAL_EDITS' ? 'modified' : 'unsafe', reason: error.message};
  }
}

export function diagnose(options, required = []) {
  const report = {ok: false, version: json(path.join(root, 'package.json')).version,
    node: process.version, target: path.resolve(options.target), modules: [], recovery: []};
  try {
    if (required.length) selected(required);
    report.recovery = inspectManagedRecovery(report.target);
    const context = installation(options);
    report.modules = context.modules.map(module => {
      const needed = required.includes(module.id);
      return {id: module.id, required: needed, ...inspectModule(context, module, needed)};
    });
    report.ok = !report.recovery.length && report.modules.every(m => ['installed', 'not-installed'].includes(m.status));
  } catch (error) {
    report.error = error.message;
  }
  return report;
}

function installNew(context, plans) {
  const {target, receiptPath, prior, catalog} = context;
  const parent = path.dirname(target);
  const existed = fs.existsSync(target);
  const receiptBefore = fs.existsSync(receiptPath) ? fs.readFileSync(receiptPath) : null;
  const next = {format: 1, modules: {...prior.modules}};
  // An existing target can be a mount point, or writable without write access to its parent.
  // A new target still stages beside its eventual path, so a copy failure leaves it absent.
  if (!existed) fs.mkdirSync(parent, {recursive: true});
  const staging = fs.mkdtempSync(path.join(existed ? target : parent, '.aes-install-'));
  const placed = [];
  const nextReceipt = path.join(staging, path.basename(receiptPath));
  let proposed, commitStarted = false, preserve = false;
  function readRegular(file) {
    noSymlink(file);
    const st = fs.lstatSync(file, {throwIfNoEntry: false});
    if (!st) return null;
    if (!st.isFile() || st.nlink !== 1) throw localEdits('Unsafe install receipt');
    return fs.readFileSync(file);
  }
  try {
    for (const plan of plans) {
      const prepared = path.join(staging, plan.skill);
      for (const file of files(plan.source)) write(path.join(prepared, rel(plan.source, file)), fs.readFileSync(file));
      checkManaged(prepared, plan);
      next.modules[plan.id] = {skill: plan.skill, version: catalog.version, files: plan.files};
    }
    proposed = Buffer.from(JSON.stringify(next, null, 2) + '\n');
    write(nextReceipt, proposed);

    noSymlink(target);
    fs.mkdirSync(target, {recursive: true});
    for (const plan of plans) {
      const prepared = path.join(staging, plan.skill);
      if (fs.lstatSync(plan.dest, {throwIfNoEntry: false})) throw localEdits('New destination protected: ' + plan.skill);
      const identity = fs.lstatSync(prepared);
      fs.renameSync(prepared, plan.dest);
      placed.push({plan, identity});
    }

    noSymlink(receiptPath);
    rejectHardlink(receiptPath);
    const seen = fs.existsSync(receiptPath) ? fs.readFileSync(receiptPath) : null;
    if (!isDeepStrictEqual(seen, receiptBefore)) throw localEdits('Install receipt changed');
    commitStarted = true;
    fs.renameSync(nextReceipt, receiptPath);
  } catch (error) {
    if (commitStarted) {
      let state = 'unknown';
      try {
        const live = readRegular(receiptPath);
        const pending = readRegular(nextReceipt);
        if (pending === null && live?.equals(proposed)) state = 'committed';
        else if (pending?.equals(proposed) && isDeepStrictEqual(live, receiptBefore)) state = 'previous';
      } catch { /* Unreadable or replaced receipts are not proof of a failed commit. */ }
      if (state === 'committed') return 'Install committed; the receipt was verified after an I/O error.';
      if (state !== 'previous') {
        preserve = true;
        throw Error(error.message + '; install receipt state unknown; preserved visible Skills and staging: ' +
          staging + '. Inspect before retrying.', {cause: error});
      }
    }
    const preserved = [];
    for (const {plan, identity} of placed.reverse()) {
      // Do not undo user edits, unknown files, or a replacement directory.
      try {
        const seen = fs.lstatSync(plan.dest, {throwIfNoEntry: false});
        if (!seen) continue;
        if (!seen.isDirectory() || seen.dev !== identity.dev || seen.ino !== identity.ino) {
          preserved.push(plan.id);
          continue;
        }
        checkManaged(plan.dest, plan);
        fs.rmSync(plan.dest, {recursive: true});
      } catch {
        preserved.push(plan.id);
      }
    }
    if (!existed) {
      try { fs.rmdirSync(target); } catch { /* Preserve nonempty or unavailable user directories. */ }
    }
    if (preserved.length) {
      throw Error(error.message + '; paths preserved: ' + preserved.join(', ') + '. Inspect with doctor before retrying.', {cause: error});
    }
    throw error;
  } finally {
    if (!preserve) fs.rmSync(staging, {recursive: true, force: true});
  }
}

export function manage(options) {
  const {selection = 'all', action = 'install', apply = false, keepExisting = false} = options;
  if (!['install', 'update', 'remove'].includes(action)) throw Error('Unknown action');
  const context = installation(options);
  const {target, modules, prior, sourceRoot} = context;

  // Check every selected module before writing any of them, including when expanding a starter install.
  const plans = [], unchanged = [];
  for (const {id, skill} of modules) {
    const dest = path.join(target, skill);
    noSymlink(dest);
    const old = prior.modules[id];
    if (action !== 'remove') {
      const conflict = collision(context, skill);
      if (conflict) throw Error(conflict);
    }
    const exists = fs.existsSync(dest);
    if (action === 'install' && exists && !(keepExisting && old)) {
      throw Error('Refuse overwrite or duplicate install: ' + skill);
    }
    if (action !== 'install' || exists) {
      if (!old || !exists) throw Error('Module is not managed: ' + id);
      checkManaged(dest, old);
    }
    const source = path.join(sourceRoot, skill);
    const hashes = action === 'remove' ? null : inventory(source);
    if (action === 'install' && exists) {
      if (!isDeepStrictEqual(hashes, old.files)) throw Error('Different managed version. Run update ' + id + ' first.');
      unchanged.push(id);
      continue;
    }
    plans.push({id, skill, source, dest, files: hashes});
  }
  let recoveryWarning;
  if (apply && plans.length && inspectManagedRecovery(target).length)
    throw Error('Unresolved managed recovery directory; inspect with doctor --json before changing Skills.');
  if (apply && plans.length && action === 'install') {
    recoveryWarning = installNew(context, plans);
  } else if (apply && plans.length) {
    recoveryWarning = applyManagedChanges(context, plans, action, {checkManaged, rejectHardlink});
  }
  return {
    dryRun: !apply, action, selection, target, modules: plans.map(p => p.id), unchanged,
    ...(recoveryWarning ? {recoveryWarning} : {}),
    note: 'No host configuration or credentials changed. Use --plugin-cache for a custom host cache.',
  };
}

if (isMain(import.meta.url)) {
  const {values} = parseArgs({options: {
    target: {type: 'string'}, module: {type: 'string'}, action: {type: 'string'}, apply: {type: 'boolean'},
    'plugin-cache': {type: 'string'}, 'other-skill-root': {type: 'string', multiple: true},
  }});
  if (!values.module) throw Error('Choose --module <id> or --module all');
  console.log(JSON.stringify(manage({
    target: values.target, selection: values.module, action: values.action, apply: values.apply,
    pluginCache: values['plugin-cache'], otherSkillRoots: values['other-skill-root'],
  }), null, 2));
}
