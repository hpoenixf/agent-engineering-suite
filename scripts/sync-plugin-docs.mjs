import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {isMain, root} from './core.mjs';
import {metadata, versionParts} from './npm-release.mjs';

const github = 'https://raw.githubusercontent.com/hpoenixf/';
const snapshot = github + 'fundlix/refs/heads/main/docs-site/package-versions.json';
const command = 'codex plugin marketplace add https://github.com/hpoenixf/agent-engineering-suite.git --ref npm-v';
const files = ['README.md', 'README.zh-CN.md', 'docs/installation.md'];

async function json(url, request) {
  const response = await request(url, {redirect:'error', cache:'no-store', signal:AbortSignal.timeout(12000)});
  assert.equal(response.status, 200, 'Cannot verify ' + url);
  return response.json();
}

export async function syncPluginDocs(dir = root, request = fetch) {
  // The other project's existing release monitor only advances this snapshot after cold installation.
  const {suite: version} = await json(snapshot, request);
  const next = versionParts(version);
  const edits = [];
  for (const file of files) {
    const path = join(dir, file), before = readFileSync(path, 'utf8');
    const lines = before.split('\n').filter(line => line.startsWith(command));
    assert.equal(lines.length, 1, 'Expected one published install command in ' + file);
    const old = versionParts(lines[0].slice(command.length));
    const delta = next.map((n,i) => n - old[i]).find(n => n !== 0) ?? 0;
    assert.ok(delta >= 0, 'Refusing to downgrade ' + file);
    if (delta) edits.push({file, path, before, after:before.replace(lines[0], command + version)});
  }
  if (edits.length) {
    const latest = await metadata('latest', request);
    assert.equal(latest.version, version, 'The verified snapshot does not yet match npm latest');
    assert.equal(latest.repository?.url, 'git+https://github.com/hpoenixf/agent-engineering-suite.git');
    const catalog = await json(github + 'agent-engineering-suite/refs/tags/npm-v' + version + '/catalog.json', request);
    assert.equal(catalog.name, 'agent-engineering-suite');
    assert.equal(catalog.version, version, 'Git tag does not contain the published Suite version');
    for (const {path,before} of edits) assert.equal(readFileSync(path,'utf8'), before, 'Docs changed during lookup');
    for (const {path,after} of edits) writeFileSync(path, after);
  }
  return {version, changed:edits.map(e => e.file)};
}

// The release monitor may already have made these exact public reads through its connectors.
// Consume only this run's URL-keyed responses, not a caller-selected version or an old receipt.
export function fromPublicReads(reads) {
  return async url => {
    assert.ok(Object.hasOwn(reads, url), 'Missing public read: ' + url);
    const {status, body} = reads[url];
    return {status, json:async () => body};
  };
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  assert.ok(!args.length || (args.length === 1 && args[0] === '--public-reads-stdin'));
  const request = args.length ? fromPublicReads(JSON.parse(readFileSync(0, 'utf8'))) : fetch;
  console.log(JSON.stringify(await syncPluginDocs(root, request)));
}
