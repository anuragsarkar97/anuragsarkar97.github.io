import { readFile } from 'node:fs/promises';
import { createRecognizer } from '../../asr/engine.js';
const read = name => readFile(new URL('../../asr/' + name, import.meta.url));
const start = performance.now();
const run = await createRecognizer(read);
console.error('Loaded in', Math.round(performance.now() - start), 'ms');
const paths = process.argv.slice(2);
if (!paths.length) {
  const wav = await read('example.wav');
  const result = run(Float32Array.from(new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) / 2), n => n / 32768));
  console.log(JSON.stringify(result));
  if (!result.text.includes('middle classes')) throw Error('Sample transcription failed');
}
for (const path of paths) {
  const b = await readFile(path);
  if (b.length % 4) throw Error('Expected 16 kHz mono float32 PCM');
  console.log(JSON.stringify({ path, ...run(new Float32Array(b.buffer, b.byteOffset, b.length / 4)) }));
}
