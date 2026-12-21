import {closeSync, fstatSync, openSync, readFileSync} from 'node:fs';
import {parse, plan, production, status} from './ops.mjs';

const [command, ...args] = process.argv.slice(2);
try {
  if (!command || command === '--help') {
    console.log('ops status|doctor <saved.log|events.json> [--issue N]\nops production <saved.log|events.json> --issue N\nops plan <candidate|preflight|deploy|start|check|migrate|refresh|rollback-check|rollback> <stage|production> [release/X.Y.Z|vX.Y.Z]\nOffline only. No requests are sent.');
  } else if (command === 'plan') {
    console.log(JSON.stringify(plan(args), null, 2));
  } else {
    if (!['doctor', 'status', 'production'].includes(command) || !(args.length === 1 ||
      (args.length === 3 && args[1] === '--issue' && /^[1-9]\d*$/.test(args[2]) && Number.isSafeInteger(Number(args[2]))))) {
      throw Error('Expected ops status|doctor|production <file> [--issue N]');
    }
    const fd = openSync(args[0], 'r');
    let result;
    try {
      const info = fstatSync(fd);
      if (!info.isFile() || info.size > 8 * 1024 * 1024) throw Error('Expected a regular file up to 8 MiB');
      result = (command === 'production' ? production : status)(parse(readFileSync(fd, 'utf8')), args[2] ? Number(args[2]) : undefined);
    } finally {
      closeSync(fd);
    }
    console.log(JSON.stringify(result, null, 2));
    if ((command === 'doctor' && !result.allSucceeded) || (command === 'production' && !result.complete)) process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof SyntaxError ? 'Malformed event JSON' : error.code ? 'Cannot read saved events' : error.message);
  process.exitCode = 2;
}
