import { createRecognizer } from '../../asr/engine.js';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = name => readFileSync(new URL('../../asr/' + name, import.meta.url));
const run = await createRecognizer(read);
const b = read('example.wav');
const sample = Float32Array.from(new Int16Array(b.buffer, b.byteOffset + 44, (b.length - 44) / 2), x => x / 32768);
const push = run.live();
let first, text = '';
for (let i = 0; i < sample.length; i += 2560) {
  text = push(sample.slice(i, i + 2560));
  if (text && first === undefined) first = (i + 2560) / 16000;
}
assert(first < sample.length / 16000);
assert.match(text, /middle class/i);
assert.match(push(new Float32Array(), true), /middle class/i);
assert.equal(run.live()(new Float32Array(8000), true), '');
assert.match(run(sample).text, /middle classes/i);
console.log('Live partials, flush, session isolation and final file pass passed.');
