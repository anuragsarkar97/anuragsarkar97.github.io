import {captionFormatter} from './vocabulary.js';
let formatCaption = captionFormatter();
import {phraseStream} from './bounded.js';
import {loadSeparator} from './music.js';
let separator, separate;
import { boost } from './levels.js';
import { createRecognizer } from './engine.js';
import { enhance } from './filter.js';

// Use a content-addressed store so updating the UI never evicts model shards.
let cache, saved = true, weights, run, live, previous, mode;
const cacheName = 'english64-assets-v1';
const binaries = {
  'rap.delta':'0b0821e3efac9da562fda56e47be3ce95675a3a2287530bc1cc16aff56b8c507',
  'separator.bin':'f20a8d3d3f66e472e3a54430204b4b3d229b77cf721a073b79cb20dcc3403022',
  'english64.wasm': '8293c0c8a4538045aa32d4c8a487a9b5412248e89dfd10045d8952c43a747412',
  'suppress.f32': '4e89b6eca00853f899032810088a362232694e73e41d4801467e32bb5707029f'
};

async function digest(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, n => n.toString(16).padStart(2, '0')).join('');
}

async function read(name, progress, size, hash = binaries[name]) {
  const url = new URL(name, import.meta.url);
  if (hash) url.searchParams.set('sha', hash);
  const get = async () => {
    if (cache && hash) {
      try {
        const hit = await cache.match(url);
        if (hit) {
          const data = new Uint8Array(await hit.arrayBuffer());
          if (await digest(data) === hash) return data;
          await cache.delete(url);
        }
      } catch { saved = false; }
    }
    const response = await fetch(url, {cache: 'no-store'});
    if (!response.ok) throw Error('Could not download ' + name);
    let data;
    if (progress) {
      const reader = response.body.getReader();
      data = new Uint8Array(size);
      let count = 0;
      for (;;) {
        const {value, done} = await reader.read();
        if (done) break;
        data.set(value, count);
        progress(count += value.length);
      }
      if (count !== size) throw Error('Incomplete model download.');
    } else data = new Uint8Array(await response.arrayBuffer());
    if (hash) {
      if (await digest(data) !== hash) throw Error('Model verification failed.');
      if (cache) {
        try { await cache.put(url, new Response(data)); }
        catch { saved = false; }
      }
    }
    return data;
  };
  return hash && navigator.locks ? navigator.locks.request(cacheName + hash, get) : get();
}

async function initialize(rap) {
  try { cache = await caches.open(cacheName); } catch { saved = false; }
  let last = -1;
  const patch=await read("rap.delta");
  run = await createRecognizer(read, fraction => {
    const percent = Math.floor(fraction * 100);
    if (percent !== last) postMessage({type:'load', percent:last = percent});
  },rap ? patch : null);
  weights = new Float32Array((await read('suppress.f32')).buffer);
  separator = loadSeparator(await read('separator.bin'));
  postMessage({type:'ready', saved});
}

function prepare(pcm, setting) {
  if (setting === 2) pcm = enhance(pcm, weights);
  if (setting) boost(pcm);
  return pcm;
}

self.onmessage = async ({data}) => {
  try {
    if (data.type === 'init') return await initialize(data.rap);
    if (data.type === 'start' || data.type === 'file') {
      formatCaption = captionFormatter(data.vocabulary);
      run.vocabulary(data.vocabulary?.list || [], data.vocabulary?.score || 0);
    }
    if (data.type === 'start') {
      mode = data.mode;
      previous = '';
      separate = data.music ? separator() : null;
      live = data.phrases ? phraseStream(run,mode) : run.live(mode);
      return;
    }
    if (data.type === 'frame') {
      if (!live) return;
      const mono=separate ? separate(data.pcm,data.right||data.pcm,!!data.last) : data.pcm;
      const text = formatCaption(live(prepare(mono, mode), data.last));
      if (text !== previous) postMessage({type:'caption', text:previous = text});
      if (data.last) live = null;
      return;
    }
    if (data.type !== 'file') return;
    live = null;
    const t = performance.now();
    if (data.mode === 2) postMessage({type:'filter'});
    let pcm=data.pcm;
    if(data.music){
      postMessage({type:'isolate'});
      const s=separator(), output=new Float32Array(pcm.length);
      let pos=0;
      for(let i=0;i<pcm.length;i+=16000){
        const l=pcm.subarray(i,i+16000), r=data.right?.subarray(i,i+16000)||l;
        const y=s(l,r,i+16000>=pcm.length);
        output.set(y,pos);pos+=y.length;
      }
      pcm=output;
    }
    pcm=prepare(pcm,data.mode);
    let count = 0;
    const result = run(pcm, (fraction, segments) => {
      postMessage({type:'decode', percent:Math.round(fraction * 100), added:segments.slice(count).map(s => ({...s, text:formatCaption(s.text)}))});
      count = segments.length;
    }, data.mode);
    result.text = formatCaption(result.text);
    for (const segment of result.segments) segment.text = formatCaption(segment.text);
    result.elapsed = (performance.now() - t) / 1000;
    postMessage({type:'done', result});
  } catch (error) {
    postMessage({type:'error', message:error.message, stage:data.type});
  }
};
