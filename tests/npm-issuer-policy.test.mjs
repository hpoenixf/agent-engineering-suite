import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const yaml = readFileSync(new URL('../.github/workflows/publish.yml', import.meta.url),'utf8');
import {issuers,releaseEvent,repositoryNames,repositoryId} from '../scripts/npm-release.mjs';
const pairs = Object.entries(issuers).map(([id,login]) => `(github.actor_id == '${id}' && github.actor == '${login}')`);
const exact = "github.ref_protected && github.actor == github.triggering_actor &&\n      (" + pairs.join(" ||\n       ") + ")";
for (const stage of ['verify','publish']) test(stage+' checks protected ref and matching actor ID/name on original trigger',()=>{
  const job=yaml.split('\n  '+stage+':\n')[1].split('\n    runs-on:')[0];
  assert.equal(job.split(exact).length,2);
  const allowed = '(' + repositoryNames.map(n => "github.repository == '" + n + "'").join(' || ') + ") && github.repository_id == '" + repositoryId + "'";
  assert.ok(job.includes(allowed));
  if (stage==='verify') assert.ok(job.includes('github.event.created && !github.event.deleted && !github.event.forced'));
  else assert.ok(job.includes("github.ref == format('refs/tags/npm-v{0}'"));
});

for (const mode of ['seal','recheck','consumer']) test(mode+' accepts exactly original owner or dedicated App, only on protected version tag',()=>{
  const tag='npm-v1.2.3';
  const identities=[['14359427','hpoenixf'],['372586567','fundlix-package-release-hpoenixf[bot]']];
  assert.deepEqual(Object.entries(issuers),identities);
  for (const [id,login] of identities) {
    const env={GITHUB_EVENT_NAME:'push',GITHUB_REF:'refs/tags/'+tag,GITHUB_REF_PROTECTED:'true',
      GITHUB_ACTOR_ID:id,GITHUB_ACTOR:login,GITHUB_TRIGGERING_ACTOR:login};
    assert.equal(releaseEvent(env,mode,tag),false);
    for(const bad of [{GITHUB_ACTOR_ID:'6356565'}, {GITHUB_ACTOR_ID:'196386564'}, {GITHUB_ACTOR_ID:'toString'},
      {GITHUB_ACTOR_ID:identities.find(([other])=>other!==id)[0]}, {GITHUB_ACTOR:'other'},
      {GITHUB_TRIGGERING_ACTOR:'different'}, {GITHUB_REF_PROTECTED:'false'}, {GITHUB_REF:'refs/tags/v1.2.3'},
      {GITHUB_EVENT_NAME:'workflow_dispatch'}]) assert.throws(()=>releaseEvent({...env,...bad},mode,tag));
  }
});
test('pull request may only seal a preview',()=>{
  const env={GITHUB_EVENT_NAME:'pull_request'};
  assert.equal(releaseEvent(env,'seal','npm-v1.2.3'),true);
  for(const mode of ['consumer','recheck']) assert.throws(()=>releaseEvent(env,mode,'npm-v1.2.3'));
});
