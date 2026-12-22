import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// Require a timezone so the same export gives the same result on every host.
export function timestamp(value) {
  if (typeof value !== 'string') return NaN;
  const match = /^((?:\d{4}|[+-]\d{6})-\d{2}-\d{2})T.*(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return NaN;
  // Check the calendar date before applying the offset. Date.parse can roll it forward.
  const date = match[1];
  const midnight = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(midnight.getTime()) || !midnight.toISOString().startsWith(`${date}T`)) {
    return NaN;
  }
  return Date.parse(value);
}

export function summarize(pullRequests) {
  if (!Array.isArray(pullRequests)) throw new Error('Expected an array of pull requests');
  const summary = {
    total: pullRequests.length,
    reviewed: 0,
    unreviewed: 0,
    invalid: 0,
    meanWaitMinutes: null,
  };
  let totalWait = 0;
  for (const request of pullRequests) {
    const { openedAt, reviews } = request ?? {};
    const start = timestamp(openedAt);
    if (!Number.isFinite(start) || !Array.isArray(reviews)) {
      summary.invalid++;
      continue;
    }
    let first = Infinity;
    let invalidReview = false;
    for (const review of reviews) {
      if (!review || typeof review !== 'object' || Array.isArray(review)) {
        invalidReview = true;
        break;
      }
      if (review.kind !== 'review' || review.actor !== 'human') continue;
      const end = timestamp(review.submittedAt);
      if (!Number.isFinite(end) || end < start) {
        invalidReview = true;
        break;
      }
      first = Math.min(first, end);
    }
    if (invalidReview) {
      summary.invalid++;
    } else if (first === Infinity) {
      summary.unreviewed++;
    } else {
      summary.reviewed++;
      totalWait += first - start;
    }
  }
  if (summary.reviewed > 0) summary.meanWaitMinutes = totalWait / summary.reviewed / 60_000;
  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const input = process.argv[2];
    if (!input) throw new Error('Usage: node report.mjs <export.json>');
    console.log(JSON.stringify(summarize(JSON.parse(readFileSync(input, 'utf8'))), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
