import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {appendFileSync, copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

const name = '@fundlix/suite';
// The name may change, the reviewed repository identity may not. Local
// archives use the intended canonical metadata; CI must identify its source
// through both the exact observed name and immutable GitHub repository ID.
export const repositoryId = '1436819866';
export const repositoryNames = Object.freeze([
  'hpoenixf/agent-engineering-suite',
  'hpoenixf/fundlix-suite',
]);
export function publicationRepository(env = process.env, required = false) {
  const named = repositoryNames.includes(env.GITHUB_REPOSITORY);
  // Contributor forks may exercise the offline pack/consumer lane. A
  // publishing invocation (or a half-match to upstream) must still prove both.
  if (!required && !named && env.GITHUB_REPOSITORY_ID !== repositoryId)
    return repositoryNames[1];
  assert.ok(named, 'Unexpected Suite repository name');
  assert.equal(env.GITHUB_REPOSITORY_ID, repositoryId, 'Unexpected Suite repository ID');
  return env.GITHUB_REPOSITORY;
}
const registry = 'https://registry.npmjs.org/';
const hash = (bytes, algorithm = 'sha256', encoding = 'hex') =>
  createHash(algorithm).update(bytes).digest(encoding);
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function versionParts(version) {
  assert.ok(typeof version === 'string' && stable.test(version));
  const numbers = version.split('.').map(Number);
  assert.ok(numbers.every(Number.isSafeInteger));
  return numbers;
}

export function validate(pkg, tag, repository = publicationRepository()) {
  assert.ok(repositoryNames.includes(repository));
  versionParts(pkg.version);
  assert.equal(tag, 'npm-v' + pkg.version);
  assert.equal(pkg.name, name);
  assert.equal(pkg.repository.url, 'git+https://github.com/' + repository + '.git');
  assert.equal(pkg.private, undefined);
  assert.equal(pkg.scripts, undefined);
  assert.deepEqual(pkg.publishConfig, {access: 'public'});
  assert.deepEqual(pkg.bin, {'agent-engineering-suite': 'bin/agent-engineering-suite.mjs'});
}

async function metadata(version, request) {
  const response = await request(registry + '@fundlix%2fsuite/' + version,
    {redirect: 'error', signal: AbortSignal.timeout(15000)});
  const body = await response.json();
  if (response.status === 404 && body === 'version not found: ' + version && version !== 'latest') return null;
  assert.equal(response.status, 200, 'Unexpected registry response');
  assert.equal(body.name, name);
  versionParts(body.version);
  if (version !== 'latest') assert.equal(body.version, version);
  return body;
}

export async function eligible(version, request = fetch) {
  const target = versionParts(version);
  if (await metadata(version, request)) return false;
  const latest = versionParts((await metadata('latest', request)).version);
  const first = target.findIndex((n, i) => n !== latest[i]);
  assert.ok(first !== -1 && target[first] > latest[first], 'Refusing to move latest backwards');
  return true;
}

export function inspect(file, tag, expected) {
  const bytes = readFileSync(file);
  const sha256 = hash(bytes);
  if (expected !== undefined) assert.equal(sha256, expected, 'Archive changed after tests');
  const pkg = JSON.parse(execFileSync('tar', ['-xOzf', file, 'package/package.json']));
  validate(pkg, tag);
  return {name, version: pkg.version, sha256, integrity: 'sha512-' + hash(bytes, 'sha512', 'base64')};
}

export async function verifyPublic(receipt, request = fetch, delay = sleep) {
  let archiveStatus;
  for (let attempt = 0; attempt < 30; attempt++) {
    if (attempt) await delay(10000);
    const current = await metadata(receipt.version, request);
    if (!current) continue;
    assert.equal(current.dist.integrity, receipt.integrity);
    const latest = await metadata('latest', request);
    if (latest.version !== receipt.version || !current.dist.attestations?.provenance) continue;
    assert.equal(latest.dist.integrity, receipt.integrity);
    assert.equal(current.dist.tarball, registry + name + '/-/suite-' + receipt.version + '.tgz');
    const tar = await request(current.dist.tarball, {
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(30000),
    });
    archiveStatus = tar.status;
    if (tar.status === 404) {
      // The registry can expose version/latest/provenance before its tarball is downloadable.
      await tar.body?.cancel();
      continue;
    }
    assert.equal(tar.status, 200, 'Unexpected public tarball response');
    const bytes = Buffer.from(await tar.arrayBuffer());
    assert.equal(hash(bytes), receipt.sha256);
    assert.equal('sha512-' + hash(bytes, 'sha512', 'base64'), receipt.integrity);
    return bytes;
  }
  throw Error('Registry archive, latest or provenance not visible within the bounded retry window' +
    (archiveStatus === undefined ? '' : '; last tarball HTTP status: ' + archiveStatus));
}

// These pairs are the source of truth. A contract test renders both static
// pre-checkout workflow guards from this table; do not remove the early guards.
export const issuers = Object.freeze({
  '14359427': 'hpoenixf',
  '372586567': 'fundlix-package-release-hpoenixf[bot]',
});

export function releaseEvent(env, mode, tag) {
  assert.ok(['seal', 'recheck', 'consumer'].includes(mode));
  if (env.GITHUB_EVENT_NAME === 'pull_request') {
    assert.equal(mode, 'seal');
    return true;
  }
  assert.equal(env.GITHUB_EVENT_NAME, 'push');
  assert.equal(env.GITHUB_REF, 'refs/tags/' + tag);
  assert.equal(env.GITHUB_REF_PROTECTED, 'true');
  assert.ok(Object.hasOwn(issuers, env.GITHUB_ACTOR_ID));
  assert.equal(env.GITHUB_ACTOR, issuers[env.GITHUB_ACTOR_ID]);
  assert.equal(env.GITHUB_TRIGGERING_ACTOR, env.GITHUB_ACTOR);
  return false;
}

async function main() {
  const env = process.env;
  const mode = process.argv[2];
  assert.ok(['seal', 'recheck', 'consumer'].includes(mode));
  publicationRepository(env, true);
  assert.match(env.GITHUB_SHA, /^[a-f0-9]{40}$/);
  const version = JSON.parse(readFileSync('package.json')).version;
  versionParts(version);
  const tag = 'npm-v' + version;
  const preview = releaseEvent(env, mode, tag);
  const dir = join(env.RUNNER_TEMP, 'verified-suite');
  const file = join(dir, 'package.tgz');
  const proof = join(dir, 'receipt.json');
  if (mode === 'seal') {
    mkdirSync(dir);
    copyFileSync('.npm-release/fundlix-suite-' + version + '.tgz', file);
  } else {
    assert.match(env.EXPECTED_SHA256, /^[a-f0-9]{64}$/);
  }
  const receipt = {...inspect(file, tag, mode === 'seal' ? undefined : env.EXPECTED_SHA256), commit: env.GITHUB_SHA};
  if (mode === 'seal') writeFileSync(proof, JSON.stringify(receipt, null, 2) + '\n', {flag: 'wx'});
  else assert.deepEqual(JSON.parse(readFileSync(proof)), receipt);
  console.log(receipt);
  if (mode === 'consumer') {
    const bytes = await verifyPublic(receipt);
    writeFileSync(join(env.RUNNER_TEMP, 'public.tgz'), bytes, {flag: 'wx'});
    return;
  }
  const publish = !preview && await eligible(version);
  appendFileSync(env.GITHUB_OUTPUT, 'eligible=' + publish + '\nversion=' + version + '\nsha256=' + receipt.sha256 + '\n');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) await main();
