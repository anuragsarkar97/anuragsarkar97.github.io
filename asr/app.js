const $ = id => document.getElementById(id);
const audio = document.querySelector('audio');
const bar = document.querySelector('progress');
const sampleRow = document.querySelector('.sampleRow');
let worker, generation = 0, recorder, clock, ready = false;

for (let i = 0; i < 95; i++) {
  const line = document.createElement('i');
  const envelope = [[16, 5, .4], [34, 6, .89], [50, 3, .48], [61, 7, .95], [79, 4, .34]]
    .reduce((n, [x, w, h]) => n + h * Math.exp(-(((i - x) / w) ** 2)), 0);
  line.style.height = (5 + envelope * (57 + 43 * Math.cos(i * 1.95))) + '%';
  line.style.opacity = Math.min(1, .22 + envelope * 1.5);
  document.querySelector('.wave').append(line);
}

function show(panel) {
  for (const id of ['pick', 'active', 'recording']) $(id).hidden = panel !== id;
  sampleRow.hidden = panel !== 'pick';
  $('error').hidden = $('result').hidden = true;
  $('text').textContent = '';
  $('copy').textContent = 'Copy';
}
function endMic() {
  clearInterval(clock);
  if (recorder) {
    if (recorder.state !== 'inactive') recorder.stop();
    recorder.stream.getTracks().forEach(t => t.stop());
    recorder = null;
  }
}
function reset(error) {
  generation++;
  if (!ready) {
    worker?.terminate();
    worker = null;
  }
  endMic();
  URL.revokeObjectURL(audio.src);
  audio.removeAttribute('src');
  audio.load();
  show('pick');
  $('choose').focus();
  $('note').textContent = ready ? 'Model ready on this device' : '46 MB download on first use';
  if (error) {
    $('error').textContent = error;
    $('error').hidden = false;
  }
}
function progress(message, percent) {
  $('status').textContent = message;
  $('percent').textContent = percent == null ? '' : percent + '%';
  if (percent == null) bar.removeAttribute('value');
  else bar.value = percent;
}
function receive({data}) {
  if (data.type === 'error') return reset(data.message);
  if (data.type === 'load') return progress('Loading English64-MR', data.percent);
  if (data.type === 'decode') {
    progress('Transcribing', data.percent);
    for (const { text } of data.added || []) {
      $('result').hidden = false;
      $('text').append(($('text').textContent ? ' ' : '') + text);
    }
    return;
  }
  ready = true;
  const {text, seconds, elapsed} = data.result;
  $('clear').textContent = 'Start over';
  bar.hidden = true;
  progress(text ? seconds.toFixed(1) + ' s of audio transcribed in ' + elapsed.toFixed(2) + ' s' : 'No speech detected. Try another recording.');
  $('result').hidden = !text;
  $('text').textContent = text;
}
async function transcribe(blob, name) {
  const id = ++generation;
  show('active');
  $('filename').textContent = name;
  $('clear').textContent = 'Cancel';
  $('clear').focus();
  bar.hidden = false;
  progress('Reading audio');
  try {
    if (!blob) {
      const r = await fetch('./example.wav');
      if (!r.ok) throw Error('Could not load the sample.');
      blob = await r.blob();
    }
    if (id !== generation) return;
    audio.src = URL.createObjectURL(blob);
    const decoded = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer());
    if (id !== generation) return;
    const pcm = new Float32Array(decoded.length);
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      const samples = decoded.getChannelData(c);
      for (let i = 0; i < pcm.length; i++) pcm[i] += samples[i] / decoded.numberOfChannels;
    }
    if (!worker) {
      progress('Loading English64-MR', 0);
      worker = new Worker(new URL('./worker.js', import.meta.url), {type: 'module'});
      worker.onmessage = receive;
      worker.onerror = () => reset('Decoder unavailable. Try a recent version of Chrome or Edge.');
    }
    ready = false;
    worker.postMessage(pcm, [pcm.buffer]);
  } catch (e) {
    if (id === generation) reset(e.name === 'EncodingError' ? 'Could not decode this file. Try a WAV or MP3 recording.' : e.message);
  }
}
$('choose').onclick = () => $('file').click();
$('file').onchange = e => {
  const file = e.target.files[0];
  if (file) transcribe(file, file.name);
  e.target.value = '';
};
$('sample').onclick = () => transcribe(null, 'LibriSpeech sample.wav');
$('clear').onclick = $('discard').onclick = () => reset();
window.ondragover = window.ondrop = e => e.preventDefault();
$('drop').ondragover = () => {
  if (!$('pick').hidden) $('drop').classList.add('over');
};
$('drop').ondragleave = () => $('drop').classList.remove('over');
$('drop').ondrop = e => {
  $('drop').classList.remove('over');
  const file = e.dataTransfer.files[0];
  if (file && !$('pick').hidden) transcribe(file, file.name);
};
$('record').onclick = async () => {
  const id = ++generation;
  show('recording');
  $('micStatus').textContent = 'Allow microphone access to start';
  $('timer').textContent = '';
  $('stop').hidden = true;
  $('discard').focus();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({audio: true});
    if (id !== generation) return stream.getTracks().forEach(t => t.stop());
    const parts = [];
    const mic = recorder = new MediaRecorder(stream);
    mic.ondataavailable = e => parts.push(e.data);
    mic.onerror = () => { if (id === generation) reset('Recording failed. Try a file instead.'); };
    mic.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      if (id !== generation) return;
      clearInterval(clock);
      recorder = null;
      transcribe(new Blob(parts, {type: mic.mimeType}), 'Microphone recording');
    };
    mic.start();
    $('micStatus').textContent = 'Recording';
    $('stop').hidden = false;
    $('stop').focus();
    const start = Date.now();
    const tick = () => {
      const s = Math.floor((Date.now() - start) / 1000);
      $('timer').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    };
    tick();
    clock = setInterval(tick, 500);
  } catch {
    stream?.getTracks().forEach(t => t.stop());
    if (id === generation) reset('Microphone unavailable. Check site permissions or choose an audio file.');
  }
};
$('stop').onclick = endMic;
window.addEventListener('pagehide', () => { if (!$('recording').hidden) reset(); });
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('text').textContent);
    $('copy').textContent = 'Copied';
    setTimeout(() => { $('copy').textContent = 'Copy'; }, 1800);
  } catch {
    window.getSelection().selectAllChildren($('text'));
    $('copy').textContent = 'Select and copy';
  }
};
$('save').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([$('text').textContent + '\n'], {type: 'text/plain'}));
  a.download = 'transcript.txt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
