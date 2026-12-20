import assert from 'node:assert/strict';
import test from 'node:test';
import {eligible, validate} from '../scripts/npm-release.mjs';

const manifest = {name: '@fundlix/suite', version: '0.3.0',
  repository: {url: 'git+https://github.com/hpoenixf/agent-engineering-suite.git'},
  publishConfig: {access: 'public'}};

test('only the public staged archive and its exact stable tag can publish', () => {
  validate(manifest, 'v0.3.0');
  assert.throws(() => validate({...manifest, private: true}, 'v0.3.0'));
  assert.throws(() => validate({...manifest, name: '@fundlix/eval'}, 'v0.3.0'));
  assert.throws(() => validate(manifest, 'v0.3.1'));
});

test('registry auth failure and unknown status do not permit re-publish', async () => {
  assert.equal(await eligible('0.3.0', async () => new Response('{}')), false);
  await assert.rejects(eligible('0.3.0', async () => new Response('{}', {status:403})));
  await assert.rejects(eligible('0.3.0', async () => new Response('{}', {status:404})));
  const request = async url => url.endsWith('/latest') ?
    Response.json({name:'@fundlix/suite',version:'0.2.0'}) :
    Response.json('version not found: 0.3.0', {status:404});
  assert.equal(await eligible('0.3.0', request), true);
});
