import { createRecognizer } from './engine.js';

async function read(name, progress, size) {
  const r = await fetch(new URL(name, import.meta.url), {cache: progress ? 'force-cache' : 'default'});
  if (!r.ok) throw Error('Model download failed. Check your connection and retry.');
  if (!progress) return new Uint8Array(await r.arrayBuffer());
  const reader = r.body.getReader();
  let bytes = 0;
  const buffer = new Uint8Array(size);
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (bytes + value.length > size) throw Error("Unexpected model file size.");
    buffer.set(value, bytes);
    progress(bytes += value.length);
  }
  return buffer.subarray(0, bytes);
}

let run;
self.onmessage = async ({data}) => {
  try {
    let last = -1;
    run ??= await createRecognizer(read, fraction => {
      const percent = Math.floor(fraction * 100);
      if (percent !== last) postMessage({type: 'load', percent: last = percent});
    });
    postMessage({type: 'decode', percent: 0});
    let count = 0;
    const result = run(data, (fraction, segments) => {
      postMessage({type: 'decode', percent: Math.round(fraction * 100), added: segments.slice(count)});
      count = segments.length;
    });
    postMessage({type: 'done', result});
  } catch (error) {
    postMessage({type: 'error', message: error.message});
  }
};
