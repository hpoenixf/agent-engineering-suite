import {readFileSync} from 'node:fs';
import {compareScopes} from './compare.mjs';

const pair = JSON.parse(readFileSync(new URL('./example.json', import.meta.url), 'utf8'));
console.log(JSON.stringify(compareScopes(...pair), null, 2));
