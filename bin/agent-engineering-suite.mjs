#!/usr/bin/env node
import {existsSync, readFileSync} from 'node:fs';
import {triage, recovery} from '../lib/operations.mjs';

// Only load a companion example when the matching checkout contains it.
const commands = new Map([
  ['incident', {run: triage, example: '../examples/ops/window.json', summary: 'Group production failures and identify outstanding checks.'}],
  ['recovery', {run: recovery, example: '../examples/ops/restart.json', summary: 'Review a saved job without retrying or sending anything.'}]
]);
const work = new URL('../examples/work-overlap/compare.mjs', import.meta.url);
const release = new URL('../examples/release-evidence/review.mjs', import.meta.url);
if (existsSync(work)) commands.set('work', {
  summary: 'Worked example: compare two declared scopes from a JSON pair.',
  example: '../examples/work-overlap/example.json',
  async run(pair) {
    if (!Array.isArray(pair) || pair.length !== 2) throw Error('Expected two scope declarations');
    return (await import(work)).compareScopes(...pair);
  }
});
if (existsSync(release)) commands.set('release', {
  summary: 'Worked example: check release evidence and process observations.',
  example: '../examples/release-evidence/example.json',
  async run(data) { return (await import(release)).review(data); }
});

const [command, ...args] = process.argv.slice(2);
if (command === '--version' && !args.length) {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  console.log(manifest.version);
} else if (command === 'ops') {
  process.argv.splice(2, 1);
  await import('../skills/aes-ops/scripts/cli.mjs');
} else if (command === 'history') {
  process.argv.splice(2, 1);
  await import('../skills/aes-history/scripts/cli.mjs');
} else if (['init', 'update', 'remove', 'doctor'].includes(command)) {
  try {
    const {runSkills} = await import('./skills.mjs');
    await runSkills(command, args);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
} else if (!commands.has(command)) {
  await import('./spec-flow.mjs');
  if (!command || ['--help', '-h'].includes(command)) {
    console.log('agent-engineering-suite init [starter | custom <id>... | full] [--apply]\n  Choose project Skills. See init --help for modules, update and remove.');
    console.log('agent-engineering-suite doctor [--require <ids>] [--json]\n  Inspect project Skills without writing. Optional Skills may be absent.');
    console.log('agent-engineering-suite ops --help\n  Review saved operation events or draft an Issue title offline.');
    console.log('agent-engineering-suite history --help\n  Initialize, search, validate or protect engineering history.');
    console.log('\nOptional offline reports and worked examples:');
    for (const [name, entry] of commands) {
      console.log('agent-engineering-suite ' + name + ' <local.json | --example>\n  ' + entry.summary);
    }
  }
} else {
  try {
    if (args.length !== 1) throw Error('Expected one local JSON file or --example');
    const entry = commands.get(command);
    const source = args[0] === '--example' ? new URL(entry.example, import.meta.url) : args[0];
    const input = JSON.parse(readFileSync(source, 'utf8'));
    console.log(JSON.stringify(await entry.run(input), null, 2));
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid JSON input' :
      error.code ? 'Cannot read input or module (' + error.code + ')' : error.message);
    process.exitCode = 1;
  }
}
