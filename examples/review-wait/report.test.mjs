import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { summarize } from './report.mjs';

test('counts only human reviews and uses the earliest submission', () => {
  const example = JSON.parse(readFileSync(new URL('./example.json', import.meta.url), 'utf8'));
  assert.deepEqual(summarize(example), {
    total: 3, reviewed: 1, unreviewed: 1, invalid: 1, meanWaitMinutes: 30,
  });
});

test('counts missing review timestamps as invalid and reports no average', () => {
  assert.deepEqual(summarize([
    { openedAt: '2026-01-01T10:00:00Z', reviews: [{ kind: 'review', actor: 'human' }] },
    { openedAt: '2026-01-01T10:00:00Z', reviews: [] },
  ]), { total: 2, reviewed: 0, unreviewed: 1, invalid: 1, meanWaitMinutes: null });
});

test('rejects impossible opening and review dates and accepts a valid leap day with offsets', () => {
  assert.deepEqual(summarize([
    { openedAt: '2026-02-30T10:00:00Z', reviews: [] },
    {
      openedAt: '2026-02-28T10:00:00Z',
      reviews: [{ kind: 'review', actor: 'human', submittedAt: '2026-02-30T10:00:00+01:00' }],
    },
    {
      openedAt: '2024-02-29T23:45:00-02:00',
      reviews: [{ kind: 'review', actor: 'human', submittedAt: '2024-03-01T02:15:00Z' }],
    },
  ]), { total: 3, reviewed: 1, unreviewed: 0, invalid: 2, meanWaitMinutes: 30 });
});

test('counts null pull requests and malformed review entries without aborting', () => {
  const openedAt = '2026-01-01T10:00:00Z';
  const review = { kind: 'review', actor: 'human', submittedAt: '2026-01-01T10:20:00Z' };
  assert.deepEqual(summarize([
    null,
    { openedAt, reviews: null },
    { openedAt, reviews: [review, null] },
    { openedAt, reviews: [false] },
    { openedAt, reviews: [review] },
    { openedAt, reviews: [] },
  ]), { total: 6, reviewed: 1, unreviewed: 1, invalid: 4, meanWaitMinutes: 20 });
});
