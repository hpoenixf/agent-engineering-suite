import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {eligible, validate, verifyPublic, publicationRepository} from '../scripts/npm-release.mjs';

const pkg = {
  name: '@fundlix/suite', version: '0.3.0', publishConfig: {access: 'public'},
  repository: {url: 'git+https://github.com/' + publicationRepository() + '.git'},
  bin: {'agent-engineering-suite': 'bin/agent-engineering-suite.mjs'},
};
const response = (body, status = 200) => ({status, json: async () => body});
const absent = response('version not found: 0.3.0', 404);
const replies = (...rows) => async () => rows.shift();

test('only the scoped stable tarball can be selected by its exact npm tag', () => {
  validate(pkg, 'npm-v0.3.0');
  for (const tag of ['v0.3.0','npm-v0.3.1','npm-v0.3.0-rc']) assert.throws(() => validate(pkg, tag));
  for (const change of [{name:'suite'}, {version:'0.3.00'}, {repository:{url:'another'}},
    {private:true}, {scripts:{}}, {publishConfig:{access:'public',registry:'another'}}]) {
    assert.throws(() => validate({...pkg, ...change}, 'npm-v0.3.0'));
  }
});

test('repository rename preserves the same ID and exact matching publication metadata', () => {
  const names = ['hpoenixf/agent-engineering-suite', 'hpoenixf/fundlix-suite'];
  assert.equal(publicationRepository({}), names[1]);
  assert.throws(() => publicationRepository({}, true));
  const fork = {GITHUB_REPOSITORY:'contributor/fundlix-suite',GITHUB_REPOSITORY_ID:'9'};
  assert.equal(publicationRepository(fork), names[1]);
  assert.throws(() => publicationRepository(fork,true));
  assert.throws(() => publicationRepository({...fork,GITHUB_REPOSITORY:names[1]}));
  assert.throws(() => publicationRepository({...fork,GITHUB_REPOSITORY_ID:'1436819866'}));
  for (const name of names) {
    const env = {GITHUB_REPOSITORY:name,GITHUB_REPOSITORY_ID:'1436819866'};
    assert.equal(publicationRepository(env,true), name);
    const manifest = {...pkg,repository:{url:'git+https://github.com/' + name + '.git'}};
    validate(manifest,'npm-v0.3.0',name);
    assert.throws(() => validate(manifest,'npm-v0.3.0',names.find(x=>x!==name)));
    for (const bad of [{GITHUB_REPOSITORY_ID:'1'},{GITHUB_REPOSITORY:'someone/fundlix-suite'},
      {GITHUB_REPOSITORY:'hpoenixf/other'}]) assert.throws(()=>publicationRepository({...env,...bad},true));
  }
});

test('existing version skips publishing and a network error never authorizes a release', async () => {
  assert.equal(await eligible(pkg.version, replies(response(pkg))), false);
  assert.equal(await eligible(pkg.version, replies(absent, response({...pkg,version:'0.2.9'}))), true);
  for (const first of [response({},404), response({},401), response('version not found: 0.3.1',404),response({},503)]) {
    await assert.rejects(eligible(pkg.version, replies(first)));
  }
  await assert.rejects(eligible(pkg.version, replies(absent, response({...pkg,version:'0.10.0'}))));
  await assert.rejects(eligible(pkg.version, async () => { throw Error('offline'); }));
});

test('anonymous readback checks exact bytes, provenance and latest after propagation', async () => {
  const bytes = Buffer.from('fixture');
  const receipt = {version:pkg.version, sha256:createHash('sha256').update(bytes).digest('hex'),
    integrity:'sha512-' + createHash('sha512').update(bytes).digest('base64')};
  const dist = {integrity:receipt.integrity, attestations:{provenance:{predicateType:'https://slsa.dev/provenance/v1'}},
    tarball:'https://registry.npmjs.org/@fundlix/suite/-/suite-0.3.0.tgz'};
  const info = response({...pkg,dist});
  const download = {status:200, arrayBuffer:async () => bytes};
  const noWait = async () => {};
  let retryCount = 0;
  let cancelled = 0;
  const missingArchive = {status:404, body:{cancel:async () => { cancelled++; }}};
  assert.deepEqual(await verifyPublic(receipt, replies(info,info,missingArchive,info,info,download),
    async () => { retryCount++; }), bytes);
  assert.equal(retryCount, 1);
  assert.equal(cancelled, 1);
  await assert.rejects(verifyPublic(receipt, async url => url === dist.tarball ? missingArchive : info, noWait),
    /last tarball HTTP status: 404/);
  await assert.rejects(verifyPublic(receipt, replies(info,info,{status:401}),
    async () => { assert.fail('Unexpected response must fail immediately'); }), /Unexpected public tarball response/);
  assert.deepEqual(await verifyPublic(receipt, replies(absent,info,info,download), noWait),bytes);
  await assert.rejects(verifyPublic({...receipt,sha256:'changed'}, replies(info,info,download), noWait));
  await assert.rejects(verifyPublic(receipt, async () => response({...pkg,dist:{...dist,attestations:{}}}), noWait));
  await assert.rejects(verifyPublic(receipt, replies(response({...pkg,dist:{...dist,integrity:'wrong'}})), noWait));
});
