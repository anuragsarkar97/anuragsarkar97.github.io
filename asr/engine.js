const utf8 = new TextDecoder();
export async function createRecognizer(read, progress = () => {}) {
  const files = JSON.parse(utf8.decode(await read('model.json')));
  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  const { instance } = await WebAssembly.instantiate(await read('english64.wasm'));
  const e = instance.exports;
  let complete = 0;
  for (const [id, file] of files.entries()) {
    const data = await read(file.name, n => progress((complete + n) / total), file.bytes, file.sha256);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
    const hash = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
    if (data.length !== file.bytes || hash !== file.sha256) throw Error('Model download failed verification. Please retry.');
    const p = e.reserve_asset(id, file.size);
    if (!p) throw Error('Incompatible model version.');
    let offset = 0;
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    for await (const bytes of stream) {
      if (offset + bytes.length > file.size) throw Error('Invalid model size.');
      new Uint8Array(e.memory.buffer, p + offset, bytes.length).set(bytes);
      offset += bytes.length;
    }
    if (offset !== file.size || !e.accept_asset()) throw Error('Could not load model.');
    complete += data.byteLength;
    progress(complete / total);
  }
  function transcribe(pcm, update = () => {}, quiet = false) {
    if (!(pcm instanceof Float32Array) || !pcm.length) throw Error('Expected 16 kHz mono samples.');
    const start = performance.now();
    const ptr = e.start_audio(quiet);
    if (!ptr) throw Error('Could not start decoder.');
    const segments = [];
    for (let i = 0; i < pcm.length; i += 16000) {
      const chunk = pcm.subarray(i, i + 16000);
      new Float32Array(e.memory.buffer, ptr, chunk.length).set(chunk);
      const n = e.push_audio(chunk.length, i + chunk.length === pcm.length);
      if (n < 0) throw Error('Invalid audio samples.');
      if (n) {
        const lines = utf8.decode(new Uint8Array(e.memory.buffer, e.segment_data(), n));
        for (const line of lines.trimEnd().split('\n')) {
          const [from, to, text] = line.split('\t');
          if (text) segments.push({ start: Number(from), end: Number(to), text });
        }
      }
      update((i + chunk.length) / pcm.length, segments);
    }
    return { text: segments.map(s => s.text).join(' '), segments, seconds: pcm.length / 16000,
      elapsed: (performance.now() - start) / 1000, wasmBytes: e.memory.buffer.byteLength };
  };
  // A live session shares the already loaded model with the file decoder.
  transcribe.live = (mode = 0) => {
    const ptr = e.start_live(mode);
    if (!ptr) throw Error('Live decoder could not start.');
    let committed = '', draft = '';
    return (samples, last = false) => {
      if (samples.length > 16000) throw Error('Live chunk exceeds one second.');
      new Float32Array(e.memory.buffer, ptr, samples.length).set(samples);
      const n = e.push_live(samples.length, last);
      if (n < 0) throw Error('Invalid live samples.');
      if (n) {
        const events = utf8.decode(new Uint8Array(e.memory.buffer, e.segment_data(), n));
        for (const event of events.trimEnd().split('\n')) {
          const value = event.slice(1).trim();
          switch (event[0]) {
            case 'C': committed = [committed, value].filter(Boolean).join(' '); draft = ''; break;
            case 'R': committed = value; draft = ''; break;
            case 'P': draft = value; break;
          }
        }
      }
      return [committed, draft].filter(Boolean).join(' ');
    };
  };
  return transcribe;
}
