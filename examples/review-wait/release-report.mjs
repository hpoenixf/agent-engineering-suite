import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { summarize, timestamp } from './report.mjs';

const unknown = reason => ({ status: 'unknown', minutes: null, reason });
const notObserved = reason => ({ status: 'not-observed', minutes: null, reason });
const measured = (from, to) => ({ status: 'measured', minutes: (to - from) / 60_000 });

function observe(item, published, cutoff) {
  const opened = timestamp(item.openedAt);
  const reviews = Array.isArray(item.reviews) ? item.reviews.filter(event => {
    const when = timestamp(event?.submittedAt);
    return !Number.isFinite(when) || when <= cutoff;
  }) : item.reviews;
  const stats = summarize([{ openedAt: item.openedAt, reviews }]);
  const reviewed = stats.reviewed && opened <= cutoff ? opened + Math.round(stats.meanWaitMinutes * 60_000) : null;
  const review = opened > cutoff ? unknown('opening-after-cutoff')
    : stats.invalid ? unknown('invalid-or-missing-review-timestamp')
    : reviewed !== null ? measured(opened, reviewed) : notObserved('no-human-review-by-cutoff');

  const accepted = timestamp(item.acceptedAt);
  const acceptance = reviewed === null ? unknown('review-start-not-observed')
    : !Number.isFinite(accepted) ? unknown('acceptance-timestamp-unavailable')
    : accepted < reviewed ? unknown('acceptance-before-review')
    : accepted > cutoff ? notObserved('acceptance-after-cutoff') : measured(reviewed, accepted);

  const reopened = timestamp(item.reopenedAt);
  const tracked = timestamp(item.reopenTrackingThrough);
  let reopen;
  if (item.reopenedAt != null && (!Number.isFinite(reopened) || reopened < published)) {
    reopen = unknown('invalid-post-release-reopen');
  } else if (Number.isFinite(reopened) && reopened <= cutoff) {
    reopen = measured(published, reopened);
  } else if (Number.isFinite(tracked) && tracked >= cutoff) {
    reopen = notObserved('no-reopen-in-observed-window');
  } else {
    reopen = unknown('reopen-coverage-incomplete');
  }
  return { id: item.id, review, acceptance, reopen };
}

function aggregate(rows, key) {
  const spans = rows.map(row => row[key]);
  const times = spans.filter(span => span.status === 'measured').map(span => span.minutes);
  return {
    sampleSize: spans.length,
    measured: times.length,
    notObserved: spans.filter(span => span.status === 'not-observed').length,
    unknown: spans.filter(span => span.status === 'unknown').length,
    meanDenominator: times.length,
    meanMinutes: times.length ? times.reduce((n, value) => n + value, 0) / times.length : null,
  };
}

export function compareReleaseWait(snapshot) {
  if (!Array.isArray(snapshot?.releases)) throw new Error('Missing release cohorts');
  const start = timestamp(snapshot.from);
  const end = timestamp(snapshot.through);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) throw new Error('Invalid report window');
  const versions = new Set();
  const releases = snapshot.releases.map(release => {
    const published = timestamp(release?.publishedAt);
    if (!release?.version || versions.has(release.version) || !Number.isFinite(published) ||
      published < start || published > end || !Array.isArray(release.items)) throw new Error('Invalid release cohort');
    versions.add(release.version);
    const ids = new Set();
    const observations = release.items.map(item => {
      if (typeof item?.id !== 'string' || !item.id.trim() || ids.has(item.id)) throw new Error('Invalid or duplicate item');
      ids.add(item.id);
      return observe(item, published, end);
    });
    const reopen = aggregate(observations, 'reopen');
    const knownDenominator = reopen.measured + reopen.notObserved;
    return {
      version: release.version, publishedAt: release.publishedAt,
      review: aggregate(observations, 'review'),
      acceptance: aggregate(observations, 'acceptance'),
      reopen: { ...reopen, observedReopens: reopen.measured, knownDenominator },
      observations,
    };
  });
  return { from: snapshot.from, through: snapshot.through, releases };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const input = process.argv[2];
    if (!input) throw new Error('Usage: node release-report.mjs <release-export.json>');
    console.log(JSON.stringify(compareReleaseWait(JSON.parse(readFileSync(input, 'utf8'))), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
