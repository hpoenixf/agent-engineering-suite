import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync, mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {parse, plan, status} from '../skills/aes-ops/scripts/ops.mjs';

const events = parse(readFileSync(new URL('../skills/aes-ops/example.json', import.meta.url), 'utf8'));
const [queued, claimed, running, done] = events;

test('parse job lines without echoing unrelated data, and deduplicate polls', () => {
  const rows = [queued, claimed, claimed, running, done];
  const log = ['ignored private payload', ...rows.map(r => '2026-01-01T12:00:08.000Z Ops event ' + JSON.stringify(r))].join('\n');
  const result = status(parse(log), 17);
  assert.equal(result.allSucceeded, true);
  assert.equal(result.requests[0].history.length, 4);
  assert.equal(result.requests[0].claimedAt, claimed.at);
  assert.throws(() => status(events, 12));
  assert.throws(() => status(parse('no evidence')));
});

test('a timed-out operation can have a confirmed claim, an unknown claim or a running host', () => {
  const timeout = {...done, status: 'UNKNOWN', code: 'RECEIPT_TIMEOUT'};
  for (let n = 1; n <= 3; n++) {
    const result = status([...events.slice(0, n), timeout]);
    assert.equal(result.allSucceeded, false);
    const [row] = result.requests;
    assert.equal(row.lastConfirmed, events[n - 1].status);
    assert.equal(row.claim, n > 1 ? 'confirmed' : 'unobserved');
    assert.equal(row.retryAuthorized, false);
  }
  assert.equal(status([queued, done]).requests[0].claim, 'unobserved');
  const expired = {...done, status: 'EXPIRED', code: 'UNCLAIMED_CONFIRMED'};
  assert.equal(status([queued, expired]).requests[0].claim, 'unclaimed');
  assert.throws(() => status([queued, claimed, expired]));
  assert.throws(() => status([queued, {...expired, code: 'TIMEOUT'}]));
});

test('a passed release check does not hide a blocked handoff on the same issue', () => {
  const gate = events.map(r => ({...r, operation: 'release-check'}));
  const deploy = [queued, claimed, {...done, status: 'BLOCKED', code: 'PAIR_BUSY'}]
    .map(r => ({...r, requestId: 'b'.repeat(64), operation: 'handoff'}));
  assert.deepEqual(status([...gate, ...deploy]).requests.map(r => r.status), ['SUCCEEDED', 'BLOCKED']);
});

test('reject malformed, conflicting, mixed or extra fields', () => {
  for (const change of [{issue: 5}, {environment: 'production'}, {secret: 'no'}, {operation: 'start'},
    {at: '2026-02-30T00:00:00Z'}, {code: 'OTHER'}, {schema: 'unknown'}, {status: 'EXPIRED'}]) {
    assert.throws(() => status([queued, {...claimed, ...change}]));
  }
  for (const rows of [[running], [queued, running], [...events, claimed], [queued, claimed, {...running, at: queued.at}]]) {
    assert.throws(() => status(rows));
  }
});

test('draft only fixed Issue titles for compatible environments', () => {
  for (const [args, title] of [
    ['deploy stage release/1.2.3', '/stage release/1.2.3'], ['check stage', '/ops check stage'],
    ['preflight production v1.2.3', '/preflight production v1.2.3'], ['start stage', '/start stage'],
    ['rollback production v1.2.3', '/rollback production v1.2.3'], ['candidate stage release/1.2.3', '/candidate release/1.2.3'],
  ]) {
    const result = plan(args.split(' '));
    assert.equal(result.title, title);
    assert.equal(result.submitted, false);
  }
  for (const args of ['deploy production release/1.2.3', 'rollback stage', 'rollback stage v01.2.3',
    'start prod', 'start stage now', 'check stage --apply', 'deploy stage v1.2.3\n']) {
    assert.throws(() => plan(args.split(' ')));
  }
});

test('doctor distinguishes a failed operation and invalid input, with no raw payload in errors', t => {
  const dir = mkdtempSync(join(tmpdir(), 'ops-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const run = (...args) => spawnSync(process.execPath, ['bin/agent-engineering-suite.mjs', 'ops', ...args], {encoding:'utf8'});
  const file = join(dir, 'events.json');
  writeFileSync(file, JSON.stringify([queued, claimed, running, {...done, status:'FAILED', code:'CHECK_FAILED'}]));
  assert.equal(run('status', file).status, 0);
  assert.equal(run('doctor', file).status, 1);
  writeFileSync(file, 'Ops event {"secret":"sample-private"');
  const failed = run('doctor', file);
  assert.equal(failed.status, 2);
  assert.doesNotMatch(failed.stderr + failed.stdout, /sample-private/);
});

test('production requires all three sequential requests under one Issue', async () => {
  const {production} = await import('../skills/aes-ops/scripts/ops.mjs');
  const rows = parse(readFileSync(new URL('../skills/aes-ops/production.json', import.meta.url), 'utf8'));
  const log = rows.map(row => 'job\tstep\t2026-01-01T12:00:00Z Ops event ' + JSON.stringify(row)).join('\n');
  const report = production(parse(log), 42);
  assert.equal(report.complete, true);
  assert.equal(report.liveVerified, false);
  assert.equal(report.retryAuthorized, false);
  assert.equal(production(rows.slice(0, 8), 42).firstUnconfirmed, 'handoff');
  const interrupted = [...rows.slice(0, -1), {...rows.at(-1), status:'UNKNOWN', code:'HANDOFF_TIMEOUT'}];
  assert.equal(production(interrupted, 42).complete, false);
  assert.equal(production(rows.map((r,i) => i < 8 ? r : {...r,issue:43}), 42).complete, false);
  assert.throws(() => production(rows));
  assert.throws(() => production(rows.map(r => ({...r,environment:'stage'})), 42));
  assert.throws(() => production([...rows.slice(0,3), rows[4], rows[3], ...rows.slice(5)],42));
  assert.throws(() => production([...rows.slice(0,4), ...rows.slice(8)],42));
});
