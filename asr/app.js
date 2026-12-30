import {follower} from './follow.js';
let follow;
import { setSource } from './translate.js';
const $ = id => document.getElementById(id);
import {makeVocabulary, terms} from './vocabulary.js';
const profile=$('profile'), names=$('names');
const examples={
  engineering:terms.engineering.length+' terms including LLM, MLP, Kubernetes and AWS. Spelled letters like “L L M” are joined automatically.',
  systems:terms.systems.length+' terms including Raft, quorum, consistent hashing, Kafka and gRPC.',
  companies:terms.companies.length+' names including Microsoft, OpenAI, Infosys and PhonePe.',
  workplace:'44 terms including Jira, Confluence, Salesforce and SRE.',
  custom:'Give the recognizer hints for your own names and acronyms.'
};
const defaultHelp=$('examples').textContent;
function vocabulary(){
  const hints=makeVocabulary(profile.value, names.value, $('shorten').checked, $('includeCompanies').checked);
  const {count,invalid}=hints;
  $('count').textContent=count+' of 20 entries'+(invalid?' · '+invalid+' skipped. Use one short name or alias per line.':'');
  $('forget').disabled=names.value.length===0;
  return hints;
}
let priorMusic;
function updateSummary(){
  const combined=!$('companyOption').hidden && $('includeCompanies').checked;
  $('selected').textContent=profile.value?' · '+profile.selectedOptions[0].textContent+(combined?' + companies':''):'';
}
$('includeCompanies').onchange=updateSummary;
function changeProfile(){
  const key=profile.value;
  if(key && priorMusic===undefined){
    priorMusic=$('music').checked;
    $('music').checked=false;
  }else if(!key&&priorMusic!==undefined){
    $('music').checked=priorMusic;priorMusic=undefined;
  }
  $('personal').hidden=!key;
  $('aiOptions').hidden=key!=='engineering';
  $('companyOption').hidden=!['engineering','systems','workplace'].includes(key);
  updateSummary();
  $('examples').textContent=key?examples[key]+' Selecting a vocabulary turns off vocal isolation for speech.':defaultHelp;
  vocabulary();
}
profile.onchange=changeProfile;
names.oninput=vocabulary;
$('forget').onclick=()=>{names.value='';vocabulary();names.focus();};
window.addEventListener('pageshow',event=>{
  if(!event.persisted){
    profile.value='';names.value='';$('includeCompanies').checked=false;$('shorten').checked=false;
    changeProfile();
  }
});
const audio = document.querySelector('audio');
const bar = document.querySelector('progress');
const sampleRow = document.querySelector('.sampleRow');
function syncMode() {
  $('filterOption').hidden = !$('quiet').checked;
  if (!$('quiet').checked) $('reduce').checked = false;
}
$('quiet').onchange = syncMode;
syncMode();
let lastClip, meterContext, meterFrame, capture, fullStream, warm = false;
const mode = () => $('reduce').checked ? 2 : $('quiet').checked ? 1 : 0;
const tabSupported = !!navigator.mediaDevices?.getDisplayMedia;
$('tab').hidden = !tabSupported;
if (!tabSupported) document.querySelector('#pick p').textContent = 'Use your microphone or choose an audio file.';
const shell = 'serviceWorker' in navigator
  ? navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'})
     .then(() => navigator.serviceWorker.ready).then(() => true).catch(() => false)
  : Promise.resolve(false);
function controls(enabled) {
  for (const id of ['record','tab','choose','sample']) $(id).disabled = !enabled;
}
function loadModel() {
  worker?.terminate();
  warm = ready = false;
  controls(false);
  $('reload').hidden = true;
  $('encoder').disabled=true;
  $('error').hidden = true;
  $('note').textContent = 'Loading English64 · 49 MB';
  worker = new Worker(new URL('./worker.js', import.meta.url), {type:'module'});
  worker.onmessage = receive;
  worker.onerror = () => failed('Decoder unavailable. Try a recent version of Chrome or Edge.');
  worker.postMessage({type:'init',rap:$('encoder').checked});
}
function failed(message) {
  if (!$('pick').hidden && !warm) {
    worker?.terminate();
    $('note').textContent = 'Model unavailable';
    $('reload').hidden = false;
    $('encoder').disabled=false;
    $('error').textContent = message + ' Check your connection and retry.';
    $('error').hidden = false;
  } else reset(message);
}
function display(text, final = false) {
  $('text').textContent = text;
  if(follow && text && !$('recording').hidden){
    const matched=follow(text);
    if(matched)$('match').textContent=matched;
  }
  $('result').hidden = !text;
  if (!$('recording').hidden) $('text').scrollTop = $('text').scrollHeight;
  setSource(text, final);
}
function stopMeter() {
  if (capture) {
    capture.port.onmessage = null;
    capture.disconnect();
    capture = null;
  }
  cancelAnimationFrame(meterFrame);
  meterContext?.close().catch(() => {});
  meterContext = null;
  $('meter').hidden = true;
}
async function startMeter(stream, id) {
  try {
    const context = meterContext;
    await context.audioWorklet.addModule('./capture.js');
    if (id !== generation || context !== meterContext) return;
    if (context.sampleRate !== 16000) throw Error('Unsupported input rate');
    const analyser = meterContext.createAnalyser();
    const source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    capture = new AudioWorkletNode(context, 'english64-input', {
      channelCount:$('music').checked?2:1, channelCountMode:'explicit', outputChannelCount:[1],
      processorOptions:{stereo:$('music').checked,chunk:mode() === 2 ? 8000 : 2560}
    });
    capture.port.onmessage = ({data:{pcm,right}}) => {
      if (id === generation && recorder) worker.postMessage({type:'frame',pcm,right}, right ? [pcm.buffer,right.buffer] : [pcm.buffer]);
    };
    source.connect(capture);
    capture.connect(context.destination);
    const samples = new Float32Array(analyser.fftSize);
    $('meter').hidden = false;
    const readLevel = () => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const value of samples) sum += value * value;
      $('signal').value = Math.max(-85, 10 * Math.log10(sum / samples.length + 1e-12));
      meterFrame = requestAnimationFrame(readLevel);
    };
    readLevel();
  } catch {
    if (id === generation) {
      stopMeter();
      $('micStatus').textContent = 'Recording · captions available after Stop';
    }
  }
}
let worker, generation = 0, recorder, clock, ready = false;

for (let i = 0; i < 95; i++) {
  const line = document.createElement('i');
  const envelope = [[16, 5, .4], [34, 6, .89], [50, 3, .48], [61, 7, .95], [79, 4, .34]]
    .reduce((n, [x, w, h]) => n + h * Math.exp(-(((i - x) / w) ** 2)), 0);
  line.style.height = (5 + envelope * (57 + 43 * Math.cos(i * 1.95))) + '%';
  line.style.opacity = Math.min(1, .22 + envelope * 1.5);
  document.querySelector('.wave').append(line);
}

function show(panel, keep = false) {
  for (const id of ['pick', 'active', 'recording']) $(id).hidden = panel !== id;
  $('retry').hidden = true;
  $('copyTarget').textContent = 'Copy';
  sampleRow.hidden = panel !== 'pick';
  $('error').hidden = true;
  if (!keep) display('');
  $('copy').textContent = 'Copy';
}
function endMic() {
  stopMeter();
  clearInterval(clock);
  fullStream?.getTracks().forEach(t => t.stop());
  fullStream = null;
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
  lastClip = null;
  $('previous').hidden = true;
  $('previous').open = false;
  $('earlier').textContent = '';
  URL.revokeObjectURL(audio.src);
  audio.removeAttribute('src');
  audio.load();
  show('pick');
  $('options').open=false;
  $('choose').focus();
  if (!worker) loadModel();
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
  if (data.type === 'error') return failed(data.message);
  if (data.type === 'load') {
    $('note').textContent = 'Loading English64 · ' + data.percent + '% of 49 MB';
    return;
  }
  if (data.type === 'ready') {
    warm = ready = true;
    controls(true);
    $('encoder').disabled=false;
    $('note').textContent = data.saved ? 'Model cached on this device' : 'Ready · temporary storage';
    if (data.saved) shell.then(ok => {
      if (ok && warm) $('note').textContent = 'Model cached · ready offline';
    });
    return;
  }
  if (data.type === 'caption') {
    if (!$('recording').hidden) display(data.text);
    else if(finalizing && data.text) display(data.text);
    return;
  }
  if (data.type === 'isolate') return progress('Separating vocals');
  if (data.type === 'filter') return progress('Reducing background noise');
  if (data.type === 'decode') {
    progress('Transcribing', data.percent);
    if (!finalizing && data.added?.length) {
      display([$('text').textContent, ...data.added.map(s => s.text)].filter(Boolean).join(' '));
    }
    return;
  }
  ready = true;
  const {text, seconds, elapsed} = data.result;
  $('clear').textContent = 'Start over';
  bar.hidden = true;
  progress(text ? seconds.toFixed(1) + ' s of audio transcribed in ' + elapsed.toFixed(2) + ' s' : 'No speech detected. Try another recording.');
  $('retry').hidden = !!text && !$('quiet').checked;
  $('retry').textContent = !$('quiet').checked ? 'Retry in Whisper mode' :
    $('reduce').checked ? 'Retry without noise reduction' : 'Retry with noise reduction';
  if (!text && $('quiet').checked) progress('No speech detected. Try moving closer to the microphone in a quieter room.');
  if (text && $('quiet').checked) $('status').textContent += $('reduce').checked ? ' · Whisper mode with noise reduction' : ' · Whisper mode';
  if (finalizing && $('text').textContent && $('text').textContent!==text) {
    $('previous').hidden=false;
    $('earlier').textContent=$('text').textContent;
    $('previous').querySelector('summary').textContent='Live captions before the final pass';
    if (!text) {
      progress('Kept the live captions because the final pass was empty.');
      display($('earlier').textContent,true);
      return;
    }
  }
  display(text, true);
}
let finalizing = false;
async function transcribe(blob, name, keep = false) {
  finalizing = keep;
  ready = false;
  const id = ++generation;
  show('active', keep);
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
    lastClip = blob;
    URL.revokeObjectURL(audio.src);
    audio.src = URL.createObjectURL(blob);
    const decoded = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer());
    if (id !== generation) return;
    const music=$('music').checked;
    const pcm=new Float32Array(decoded.length);
    let right=null;
    if(music){
      pcm.set(decoded.getChannelData(0));
      if(decoded.numberOfChannels>1)right=new Float32Array(decoded.getChannelData(1));
    }else{
      for(let c=0;c<decoded.numberOfChannels;c++){
        const channel=decoded.getChannelData(c);
        for(let i=0;i<pcm.length;i++)pcm[i]+=channel[i]/decoded.numberOfChannels;
      }
    }
    worker.postMessage({type:'file',vocabulary:vocabulary(),pcm,right,music,mode:mode()},right?[pcm.buffer,right.buffer]:[pcm.buffer]);
  } catch (e) {
    if (id === generation) reset(e.name === 'EncodingError' ? 'Could not decode this file. Try a WAV or MP3 recording.' : e.message);
  }
}
$('retry').onclick = () => {
  if ($('text').textContent) {
    $('previous').querySelector('summary').textContent='Previous transcript';
    $('earlier').textContent = $('text').textContent;
    $('previous').hidden = false;
    $('previous').open = false;
  }
  if ($('quiet').checked) $('reduce').checked = !$('reduce').checked;
  else $('quiet').checked = true;
  syncMode();
  transcribe(lastClip, $('filename').textContent);
};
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
  if (file && warm && !$('pick').hidden) transcribe(file, file.name);
};
$('record').onclick = () => listen(false);
$('tab').onclick = () => listen(true);
async function listen(tab) {
  const id = ++generation;
  const guide=$('reference').value.trim();
  follow=guide ? follower(guide) : null;
  $('guide').hidden=!follow;
  $('match').textContent='Waiting for a matching phrase…';
  show('recording');
  $('micStatus').textContent = tab ? 'Select a browser tab and enable tab audio' : 'Allow microphone access to start';
  document.querySelector('label[for="signal"]').textContent = tab ? 'Tab level' : 'Mic level';
  $('timer').textContent = '';
  $('stop').hidden = true;
  $('discard').focus();
  let stream;
  try {
    // Request capture directly within the user gesture. Never record video.
    const requested = tab
      ? navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser'},audio:true,systemAudio:'exclude',selfBrowserSurface:'exclude'})
      : navigator.mediaDevices.getUserMedia({audio:$('music').checked ? {channelCount:{ideal:2},noiseSuppression:false,echoCancellation:false,autoGainControl:false} : true});
    try {
      meterContext = new AudioContext({sampleRate:16000});
      meterContext.resume().catch(() => {});
    } catch { meterContext = null; }
    stream = await requested;
    if (id !== generation) return stream.getTracks().forEach(t => t.stop());
    fullStream = stream;
    if (!stream.getAudioTracks().length) return reset('No audio shared. Select a browser tab and enable tab audio.');
    if (tab && stream.getVideoTracks()[0]?.getSettings().displaySurface &&
        stream.getVideoTracks()[0].getSettings().displaySurface !== 'browser') {
      return reset('Choose a browser tab with audio instead of a window or screen.');
    }
    for (const track of stream.getTracks()) track.onended = () => {
      if (id === generation && recorder) endMic();
    };
    const input = new MediaStream(stream.getAudioTracks());
    ready = false;
    worker.postMessage({type:'start',vocabulary:vocabulary(),mode:mode(),music:$('music').checked,phrases:$('phrases').checked});
    const parts = [];
    const mic = recorder = new MediaRecorder(input);
    mic.ondataavailable = e => parts.push(e.data);
    mic.onerror = () => { if (id === generation) reset('Recording failed. Try a file instead.'); };
    mic.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      if (id !== generation) return;
      stopMeter();
      clearInterval(clock);
      recorder = null;
      fullStream?.getTracks().forEach(t => t.stop());
      fullStream = null;
      worker.postMessage({type:'frame',pcm:new Float32Array(0),last:true});
      transcribe(new Blob(parts, {type:mic.mimeType}), tab ? 'Tab recording' : 'Microphone recording', true);
    };
    mic.start(1000);
    $('micStatus').textContent = tab ? 'Listening to tab audio' : 'Listening to your microphone';
    startMeter(input, id);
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
    if (id === generation) reset(tab ? 'Tab sharing canceled or unavailable. Choose a tab with audio.' : 'Microphone unavailable. Check site permissions or choose an audio file.');
  }
};
$('stop').onclick = endMic;
window.addEventListener('pagehide', () => { if (!$('recording').hidden) reset(); });
function exportControls(copy, save, element, filename) {
  $(copy).onclick = async () => {
    try {
      await navigator.clipboard.writeText($(element).textContent);
      $(copy).textContent = 'Copied';
      setTimeout(() => { $(copy).textContent = 'Copy'; },1800);
    } catch {
      window.getSelection().selectAllChildren($(element));
      $(copy).textContent = 'Select and copy';
    }
  };
  $(save).onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([$(element).textContent + '\n'], {type:'text/plain'}));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),1000);
  };
}
exportControls('copy','save','text','transcript.txt');
exportControls('copyTarget','saveTarget','translated','translation.txt');
$('reload').onclick = loadModel;
loadModel();

$('encoder').onchange = () => { $('error').hidden=true;loadModel(); };
