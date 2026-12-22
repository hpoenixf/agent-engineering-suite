import { readFileSync } from 'node:fs';
import { compareScopes } from '../work-overlap/compare.mjs';
import { availability } from '../contribution-availability/availability.mjs';

const fixture = JSON.parse(readFileSync(new URL('public-inputs.json', import.meta.url), 'utf8'));
if (fixture.schemaVersion !== 1) throw new Error('Unsupported replay format');

const results = Object.entries(fixture.cases).map(([id, row]) => {
  if (row.kind === 'scope') {
    const report = compareScopes(...row.input);
    return { id, before: row.before, status: report.status, shared: report.shared ?? null };
  }
  if (row.kind === 'availability') {
    const [item] = availability(row.input).issues;
    return { id, before: row.before, status: item.status, issue: item.issue };
  }
  throw new Error('Unknown replay type');
});
console.log(JSON.stringify(results, null, 2));
