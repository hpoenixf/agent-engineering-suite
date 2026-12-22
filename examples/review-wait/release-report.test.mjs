import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compareReleaseWait } from './release-report.mjs';

const load = () => JSON.parse(readFileSync(new URL('./release-example.json', import.meta.url), 'utf8'));
const summary = (sampleSize, measured, notObserved, unknown, meanMinutes) =>
  ({ sampleSize, measured, notObserved, unknown, meanDenominator: measured, meanMinutes });

test('compares two release cohorts and leaves the input evidence untouched', () => {
  const input = load();
  const before = structuredClone(input);
  const { from, through, releases: [a, b] } = compareReleaseWait(input);
  assert.deepEqual(input, before);
  assert.equal(from, '2026-04-01T00:00:00Z');
  assert.equal(through, '2026-04-07T00:00:00Z');
  assert.deepEqual(a.review, summary(3, 1, 1, 1, 30));
  assert.deepEqual(a.acceptance, summary(3, 1, 0, 2, 240));
  assert.deepEqual(a.reopen, { ...summary(3, 1, 1, 1, 1440), observedReopens: 1, knownDenominator: 2 });
  assert.deepEqual(b.review, summary(2, 2, 0, 0, 52.5));
  assert.deepEqual(b.acceptance, summary(2, 1, 0, 1, 60));
  assert.deepEqual(b.reopen, { ...summary(2, 0, 1, 1, null), observedReopens: 0, knownDenominator: 1 });
  const [a1, a2, a3] = a.observations;
  assert.equal(a1.id, 'A-1');
  assert.equal(a1.acceptance.minutes, 240);
  assert.equal(a2.review.status, 'not-observed');
  assert.equal(a3.review.status, 'unknown');
});

test('a later event is not credited before the cutoff', () => {
  const input = load();
  const item = input.releases[0].items[0];
  item.reviews = [{ kind: 'review', actor: 'human', submittedAt: '2026-04-07T00:00:01Z' }];
  item.reopenedAt = '2026-04-08T00:00:00Z';
  item.reopenTrackingThrough = '2026-04-07T00:00:00Z';
  const result = compareReleaseWait(input).releases[0].observations[0];
  assert.equal(result.review.status, 'not-observed');
  assert.equal(result.acceptance.status, 'unknown');
  assert.equal(result.reopen.status, 'not-observed');
  assert.equal(result.reopen.minutes, null);
});

test('impossible chronology and missing observations do not become zero', () => {
  const input = load();
  const item = input.releases[0].items[0];
  item.acceptedAt = '2026-04-01T09:29:59Z';
  item.reopenedAt = '2026-04-02T11:59:59Z';
  const a = compareReleaseWait(input).releases[0];
  assert.equal(a.observations[0].acceptance.reason, 'acceptance-before-review');
  assert.equal(a.observations[0].reopen.reason, 'invalid-post-release-reopen');
  assert.equal(a.acceptance.meanMinutes, null);
  assert.equal(a.reopen.meanMinutes, null);
  assert.equal(a.reopen.knownDenominator, 1);
});

test('invalid windows and duplicate items cannot inflate the denominator', () => {
  const input = load();
  assert.throws(() => compareReleaseWait({ ...input, from: '2026-02-30T00:00:00Z' }), /Invalid report window/);
  assert.throws(() => compareReleaseWait({ ...input, from: '2026-04-04T00:00:00Z' }), /Invalid release cohort/);
  input.releases[0].items.push(input.releases[0].items[0]);
  assert.throws(() => compareReleaseWait(input), /duplicate item/);
});
