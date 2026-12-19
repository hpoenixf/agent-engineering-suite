import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {isDeepStrictEqual, parseArgs} from 'node:util';
import {isMain, root, selected, files, inventory, json, write, rel, inside, noSymlink} from './core.mjs';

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
      if (!expectedDirs.has(rel(dest, p))) throw Error('Unknown directory protected: ' + rel(dest, p));
      checkDirs(p);
    }
  }
  checkDirs(dest);
  for (const file of files(dest)) rejectHardlink(file);
  if (!isDeepStrictEqual(inventory(dest), old.files)) throw Error('User edits protected: ' + old.skill);
}

export function manage({
  target, selection = 'all', action = 'install', apply = false, keepExisting = false,
  pluginCache = path.join(os.homedir(), '.codex/plugins/cache'), otherSkillRoots = [],
}) {
  if (!target) throw Error('An explicit --target skill directory is required');
  if (!['install', 'update', 'remove'].includes(action)) throw Error('Unknown action');
  target = path.resolve(target);
  const sourceRoot = path.join(root, 'skills');
  if (target === root || root.startsWith(target + path.sep) ||
      target === sourceRoot || target.startsWith(sourceRoot + path.sep)) throw Error('Refuse source installation target');
  noSymlink(target);
  const {catalog, modules} = selected(selection);
  const receiptPath = path.join(target, '.agent-engineering-suite.json');
  noSymlink(receiptPath);
  rejectHardlink(receiptPath);
  const prior = fs.existsSync(receiptPath) ? json(receiptPath) : {format: 1, modules: {}};
  if (prior?.format !== 1 || !prior.modules || typeof prior.modules !== 'object' ||
      Array.isArray(prior.modules)) throw Error('Invalid install receipt');

  // Check every selected module before writing any of them, including when expanding a starter install.
  const cached = cacheSkills(pluginCache);
  const roots = discoveryRoots(target, otherSkillRoots);
  const plans = [], unchanged = [];
  for (const {id, skill} of modules) {
    const dest = path.join(target, skill);
    noSymlink(dest);
    const old = prior.modules[id];
    if (old) {
      if (old.skill !== skill || !old.files || typeof old.files !== 'object' ||
          Array.isArray(old.files)) throw Error('Invalid module receipt');
      for (const name of Object.keys(old.files)) inside(dest, name);
    }
    if (action !== 'remove') {
      for (const scope of roots) {
        const candidate = path.join(scope, skill);
        if (fs.lstatSync(candidate, {throwIfNoEntry: false})) throw Error('Other standalone discovery scope collision: ' + candidate);
      }
      if (cached.includes(skill)) throw Error('Plugin/standalone collision (cached; active state unknown): ' + skill);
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
  if (apply && plans.length) {
    fs.mkdirSync(target, {recursive: true});
    for (const plan of plans) {
      if (action === 'remove') {
        fs.rmSync(plan.dest, {recursive: true});
        delete prior.modules[plan.id];
      } else {
        for (const file of files(plan.source)) write(path.join(plan.dest, rel(plan.source, file)), fs.readFileSync(file));
        if (action === 'update') {
          for (const name of Object.keys(prior.modules[plan.id].files)) {
            if (!Object.hasOwn(plan.files, name)) fs.unlinkSync(path.join(plan.dest, name));
          }
        }
        prior.modules[plan.id] = {skill: plan.skill, version: catalog.version, files: plan.files};
      }
    }
    noSymlink(receiptPath);
    rejectHardlink(receiptPath);
    write(receiptPath, JSON.stringify(prior, null, 2) + '\n');
  }
  return {
    dryRun: !apply, action, selection, target, modules: plans.map(p => p.id), unchanged,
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
