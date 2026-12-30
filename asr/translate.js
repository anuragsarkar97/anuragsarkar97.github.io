// Chrome manages the language pack and requires a user gesture to install it.
const $ = id => document.getElementById(id);
const menu = $('target'), status = $('languageStatus'), output = $('translated');
let translator, controller, scheduled, active = false, revision = 0, latest = '', dirty = false;
const memo = new Map();
const languages = 'ar bn bg zh-Hans zh-Hant hr cs da nl et fi fr de el gu he hi hu id it ja kn ko lv lt ml mr no pl pt ro ru sk sl es sv ta te th tr uk vi'.split(' ');
const supported = typeof globalThis.Translator?.create === 'function';

if (supported) {
  const names = new Intl.DisplayNames(['en'], {type:'language'});
  const options = languages.map(code => new Option(names.of(code), code));
  options.sort((a,b) => a.text.localeCompare(b.text));
  menu.append(...options);
  for (const option of options) {
    Translator.availability({sourceLanguage:'en',targetLanguage:option.value}).then(state => {
      if (state === 'unavailable' && !option.selected) option.remove();
    }).catch(() => {});
  }
} else {
  menu.disabled = true;
  status.textContent = 'Live English captions work here. Use desktop Chrome for on-device translation.';
}

function showText(text) {
  output.textContent = text;
  $('translation').hidden = !text;
  if (text && !$('recording').hidden) output.scrollTop = output.scrollHeight;
}
function clearTranslation() {
  ++revision;
  clearTimeout(scheduled);
  scheduled = null;
  memo.clear();
  showText('');
  dirty = false;
}
export function setSource(value, final = false) {
  latest = value.trim();
  if (!latest) { clearTranslation(); return; }
  if (!translator) return;
  dirty = true;
  if (final) {
    clearTimeout(scheduled);
    scheduled = null;
    update();
  } else if (!scheduled) {
    scheduled = setTimeout(() => { scheduled = null; update(); }, 300);
  }
}
// Bound each translation request. Reuse stable sentences while the live tail changes.
function chunks(text) {
  const list = [];
  while (text.length > 420) {
    const part = text.slice(0, 420);
    const end = Math.max(part.lastIndexOf('. '),part.lastIndexOf('? '),part.lastIndexOf('! '));
    const cut = end >= 140 ? end+1 : part.lastIndexOf(' ') > 0 ? part.lastIndexOf(' ') : 420;
    list.push(text.slice(0,cut));
    text = text.slice(cut).trim();
  }
  if (text) list.push(text);
  return list;
}
async function update() {
  if (!translator || active || !dirty) return;
  active = true;
  dirty = false;
  const id = revision, engine = translator;
  try {
    const parts = [];
    for (const piece of chunks(latest)) {
      const translated = memo.get(piece) ?? await engine.translate(piece);
      if (id !== revision) return;
      memo.set(piece,translated);
      if (memo.size > 128) memo.delete(memo.keys().next().value);
      parts.push(translated);
    }
    showText(parts.join(' '));
  } catch {
    if (revision === id) {
      showText('');
      status.textContent = 'Translation paused. Choose a language again to retry.';
      $('retryLang').hidden = false;
    }
  } finally {
    active = false;
    if (dirty) update();
  }
}

async function select() {
  clearTranslation();
  const id = ++selection, code = menu.value;
  controller?.abort();
  translator?.destroy();
  translator = null;
  $('retryLang').hidden = true;
  if (!code) { status.textContent = 'Language packs download on first use.'; return; }
  controller = new AbortController();
  output.lang = code;
  $('targetName').textContent = menu.selectedOptions[0].text;
  status.textContent = 'Preparing the language pack…';
  try {
    const model = await Translator.create({
      sourceLanguage:'en',targetLanguage:code,signal:controller.signal,
      monitor(m) {
        m.addEventListener('downloadprogress', e => {
          if (id !== selection || controller.signal.aborted || code !== menu.value) return;
          status.textContent = 'Loading language pack · ' + Math.round(e.loaded*100) + '%';
        });
      }
    });
    if (code !== menu.value || controller.signal.aborted || id !== selection) {
      model.destroy();
      return;
    }
    translator = model;
    status.textContent = 'Translation ready on this device.';
    setSource(latest,true);
  } catch {
    if (code !== menu.value || id !== selection) return;
    status.textContent = 'Language pack unavailable. Check your connection or choose another language.';
    $('retryLang').hidden = false;
  }
}
let selection = 0;
menu.onchange = $('retryLang').onclick = () => {
  select();
};
