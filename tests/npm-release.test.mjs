import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {eligible, validate, verifyPublic} from '../scripts/npm-release.mjs';

const pkg = {
  name: '@fundlix/suite', version: '0.3.0', publishConfig: {access: 'public'},
  repository: {url: 'git+https://github.com/hpoenixf/agent-engineering-suite.git'},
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

test('post-release docs use the cold-published snapshot and its matching tag, never the candidate or an old event', async (t) => {
  const {syncPluginDocs, fromPublicReads} = await import('../scripts/sync-plugin-docs.mjs');
  const {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(),'suite-pin-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  mkdirSync(join(dir,'docs'));
  const files = ['README.md','README.zh-CN.md','docs/installation.md'];
  const install = 'codex plugin marketplace add https://github.com/hpoenixf/agent-engineering-suite.git --ref npm-v';
  const text = v => 'Historical run: npm-v0.1.0\n' + install + v + '\n';
  const reset = v => files.forEach(f => writeFileSync(join(dir,f), text(v)));
  const read = () => files.map(f => readFileSync(join(dir,f),'utf8'));
  // Check the real published examples are discoverable; synthetic versions below must never edit the checkout.
  for (const file of files) assert.equal(readFileSync(new URL('../' + file,import.meta.url),'utf8')
    .split('\n').filter(line => line.startsWith(install)).length, 1);
  reset('0.5.1');
  const urls = [];
  const remote = (snapshot, latest, tag, status=200) => async url => {
    urls.push(url);
    if (url === 'https://raw.githubusercontent.com/hpoenixf/fundlix/refs/heads/main/docs-site/package-versions.json') return response({suite:snapshot});
    if (url === 'https://registry.npmjs.org/@fundlix%2fsuite/latest') return response({...pkg,version:latest});
    assert.equal(url, 'https://raw.githubusercontent.com/hpoenixf/agent-engineering-suite/refs/tags/npm-v' + snapshot + '/catalog.json');
    return response({name:'agent-engineering-suite',version:tag}, status);
  };
  assert.deepEqual((await syncPluginDocs(dir,remote('0.5.1','0.5.2','0.5.2'))).changed, []);
  assert.equal(urls.length,1); // A new candidate or registry metadata alone is not a cold-tested release.
  for (const [registry,tag,status] of [['0.5.1','0.5.2',200],['0.5.2','0.5.2',404],['0.5.2','0.5.3',200]]) {
    await assert.rejects(syncPluginDocs(dir,remote('0.5.2',registry,tag,status)));
    assert.deepEqual(read(), files.map(() => text('0.5.1')));
  }
  assert.deepEqual((await syncPluginDocs(dir,remote('0.5.2','0.5.2','0.5.2'))).changed, files);
  assert.deepEqual(read(), files.map(() => text('0.5.2')));
  await assert.rejects(syncPluginDocs(dir,remote('0.5.1','0.5.2','0.5.2')), /downgrade/);
  assert.deepEqual(read(), files.map(() => text('0.5.2')));
  const snapshotUrl = 'https://raw.githubusercontent.com/hpoenixf/fundlix/refs/heads/main/docs-site/package-versions.json';
  const reads = {[snapshotUrl]:{status:200,body:{suite:'0.5.2'}}};
  // A connector no-op needs just the current canonical snapshot. A change still needs npm AND Git.
  assert.deepEqual((await syncPluginDocs(dir,fromPublicReads(reads))).changed, []);
  reset('0.5.1');
  await assert.rejects(syncPluginDocs(dir,fromPublicReads(reads)), /Missing public read/);
  assert.deepEqual(read(), files.map(() => text('0.5.1')));
  reads['https://registry.npmjs.org/@fundlix%2fsuite/latest'] = {status:200,body:{...pkg,version:'0.5.2'}};
  reads['https://raw.githubusercontent.com/hpoenixf/agent-engineering-suite/refs/tags/npm-v0.5.2/catalog.json'] =
    {status:200,body:{name:'agent-engineering-suite',version:'0.5.2'}};
  assert.deepEqual((await syncPluginDocs(dir,fromPublicReads(reads))).changed, files);
  assert.deepEqual(read(), files.map(() => text('0.5.2')));
});
