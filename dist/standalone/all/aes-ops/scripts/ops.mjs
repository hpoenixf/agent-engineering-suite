const commands = new Set(['start', 'check', 'refresh', 'migrate', 'preflight', 'release-check',
  'handoff', 'rollback-check', 'rollback']);
const states = new Set(['QUEUED', 'CLAIMED', 'RUNNING', 'SUCCEEDED', 'BLOCKED', 'FAILED', 'UNKNOWN', 'EXPIRED']);
const next = {
  QUEUED: ['CLAIMED', 'EXPIRED', 'UNKNOWN', 'SUCCEEDED', 'BLOCKED', 'FAILED'],
  CLAIMED: ['RUNNING', 'BLOCKED', 'FAILED', 'UNKNOWN'],
  RUNNING: ['SUCCEEDED', 'BLOCKED', 'FAILED', 'UNKNOWN'],
};
const fields = new Set(['schema', 'requestId', 'issue', 'environment', 'operation', 'status', 'at', 'code']);
const validEnv = env => ['stage', 'production'].includes(env);

function check(row) {
  if (row?.schema !== 'ops-event@1' || Object.keys(row).some(k => !fields.has(k)) ||
      typeof row.requestId !== 'string' || !/^[0-9a-f]{64}$/.test(row.requestId) ||
      !Number.isSafeInteger(row.issue) || row.issue <= 0 || !validEnv(row.environment) ||
      !commands.has(row.operation) || !states.has(row.status) ||
      typeof row.at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(row.at) ||
      !Number.isFinite(Date.parse(row.at)) || new Date(row.at).toISOString() !== row.at.slice(0, -1) + '.000Z') {
    throw Error('Invalid operation event');
  }
  if (['UNKNOWN', 'BLOCKED', 'FAILED', 'EXPIRED'].includes(row.status)
    ? typeof row.code !== 'string' || !/^[A-Z][A-Z0-9_]{1,69}$/.test(row.code)
    : 'code' in row) throw Error('Invalid reason code');
  if (row.status === 'EXPIRED' && row.code !== 'UNCLAIMED_CONFIRMED') throw Error('Unconfirmed expiry');
}

export function parse(text) {
  if (text.trimStart().startsWith('[')) return JSON.parse(text);
  // Ignore other log lines. Never replay commands or print the original log.
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^(?:[^\t]+\t[^\t]+\t)?(?:\d{4}-\d\d-\d\dT[\d:.]+Z\s+)?\s*Ops event (.*)$/.exec(line);
    if (match) rows.push(JSON.parse(match[1]));
  }
  return rows;
}

export function status(rows, issue) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 10000) throw Error('Expected 1–10000 operation events');
  const groups = new Map();
  for (const row of rows) {
    check(row);
    if (issue !== undefined && issue !== row.issue) continue;
    const {requestId, environment, operation, status, at, code} = row;
    let item = groups.get(requestId);
    if (!item) {
      if (status !== 'QUEUED') throw Error('Missing queue evidence');
      item = {requestId, issue: row.issue, environment, operation, history: []};
      groups.set(requestId, item);
    }
    if (item.issue !== row.issue || item.environment !== environment || item.operation !== operation) {
      throw Error('Request identity changed');
    }
    const last = item.history.at(-1);
    if (last?.status === status && last.at === at && last.code === code) continue;
    if (last && !next[last.status]?.includes(status)) throw Error('Conflicting or out-of-order events');
    // Queue and terminal observations use runner time. Only compare host timestamps to one another.
    if (status === 'RUNNING' && last.at > at) throw Error('Host clock moved backwards');
    item.history.push(code ? {status, at, code} : {status, at});
    item.status = status;
    if (code) item.code = code;
    if (status === 'CLAIMED') item.claimedAt = at;
    if (status === 'RUNNING') item.startedAt = at;
  }
  const requests = [...groups.values()];
  if (!requests.length) throw Error('No matching request');
  for (const item of requests) {
    item.claim = item.claimedAt ? 'confirmed' : item.status === 'EXPIRED' ? 'unclaimed' : 'unobserved';
    item.lastConfirmed = item.status === 'UNKNOWN' ? item.history.at(-2).status : item.status;
    item.retryAuthorized = false;
  }
  return {requests, allSucceeded: requests.every(r => r.status === 'SUCCEEDED'), source: 'saved-events'};
}

export function plan(args) {
  const [action, env, version] = args;
  if (!validEnv(env)) throw Error('Expected stage or production');
  let title;
  if (args.length === 2 && ['start', 'rollback-check'].includes(action)) title = '/' + action + ' ' + env;
  if (args.length === 2 && ['check', 'migrate', 'refresh'].includes(action)) title = '/ops ' + action + ' ' + env;
  if (args.length === 3 && /^(v|release\/)(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/.test(version)) {
    const stable = version.startsWith('v');
    if (action === 'rollback' && stable) title = '/rollback ' + env + ' ' + version;
    if (action === 'preflight' && stable === (env === 'production')) title = '/preflight ' + env + ' ' + version;
    if (action === 'deploy' && (stable || env === 'stage')) title = '/' + env + ' ' + version;
    if (action === 'candidate' && !stable && env === 'stage') title = '/candidate ' + version;
  }
  if (!title) throw Error('Unsupported operation or version for this environment');
  return {title, submitted: false, requiresPreviousReleaseCheck: action === 'rollback'};
}

// Check the single-Issue protocol in log order, without comparing clocks across hosts.
export function production(rows, issue) {
  if (!Number.isSafeInteger(issue) || issue <= 0) throw Error('Production requires --issue N');
  const {requests} = status(rows, issue);
  const phases = ['release-check', 'preflight', 'handoff'];
  const selected = rows.filter(row => row.issue === issue);
  let previousEnd = -1;
  for (const [index, request] of requests.entries()) {
    if (request.environment !== 'production' || request.operation !== phases[index]) {
      throw Error('Expected one production release-check, preflight and handoff in order');
    }
    const first = selected.findIndex(row => row.requestId === request.requestId);
    if (first <= previousEnd || (index && requests[index - 1].status !== 'SUCCEEDED')) {
      throw Error('Previous production phase did not finish before the next request');
    }
    previousEnd = selected.findLastIndex(row => row.requestId === request.requestId);
  }
  const pending = phases.find((phase, index) => requests[index]?.status !== 'SUCCEEDED');
  return {issue, source: 'saved-events', stages: requests.map(({operation, status, code}) =>
    ({operation, status, ...(code && {code})})), complete: !pending, firstUnconfirmed: pending ?? null,
    liveVerified: false, retryAuthorized: false};
}
