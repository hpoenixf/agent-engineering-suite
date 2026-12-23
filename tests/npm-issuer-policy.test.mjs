import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const yaml = readFileSync(new URL('../.github/workflows/publish.yml', import.meta.url),'utf8');
const exact = "github.ref_protected && github.actor == github.triggering_actor &&\n      ((github.actor_id == '14359427' && github.actor == 'hpoenixf') ||\n       (github.actor_id == '372586567' && github.actor == 'fundlix-package-release-hpoenixf[bot]'))";
for (const stage of ['verify','publish']) test(stage+' checks protected ref and matching actor ID/name on original trigger',()=>{
  const job=yaml.split('\n  '+stage+':\n')[1].split('\n    runs-on:')[0];
  assert.equal(job.split(exact).length,2);
  if (stage==='verify') assert.ok(job.includes('github.event.created && !github.event.deleted && !github.event.forced'));
  else assert.ok(job.includes("github.ref == format('refs/tags/npm-v{0}'"));
});
