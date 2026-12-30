// Single-worker ABI. Buffers belong to Rust. JS writes only into the last
// reserved region and re-reads the memory view after any allocating call.
use crate::{Files, Models, Transcription};
use std::cell::RefCell;
use std::fmt::Write;

#[derive(Default)]
struct Engine {
    upload: Vec<u8>,
    acoustic: Vec<u8>,
    models: Option<&'static Models>,
    live: Option<crate::Session<'static>>,
    decoder: Option<Transcription<'static>>,
    pcm: Vec<f32>,
    text: String,
    stage: usize,
    terms: Vec<u8>,
    bonus: f32,
}

thread_local! {
    static ENGINE: RefCell<Engine> = RefCell::new(Engine::default());
}

// Keep the optional phrase list local to this worker, across short live sessions.
#[unsafe(no_mangle)]
pub extern "C" fn vocabulary(len: usize, bonus: f32) -> *mut u8 {
    ENGINE.with_borrow_mut(|e| {
        if len > 8192 || !bonus.is_finite() || !(0.0..=4.0).contains(&bonus) {
            return std::ptr::null_mut();
        }
        e.terms.resize(len, 0);
        e.bonus = bonus;
        e.terms.as_mut_ptr()
    })
}

fn terms(bytes: &[u8]) -> Vec<&str> {
    std::str::from_utf8(bytes).unwrap_or("").lines()
        .map(str::trim).filter(|s| !s.is_empty() && s.len() <= 96).take(128).collect()
}

const SIZES: [usize; 5] = [36115239, 2204103, 4096, 1332096, 21057164];

#[unsafe(no_mangle)]
pub extern "C" fn reserve_asset(id: usize, len: usize) -> *mut u8 {
    ENGINE.with_borrow_mut(|e| {
        if id != e.stage || SIZES.get(id) != Some(&len) {
            return std::ptr::null_mut();
        }
        e.upload.resize(len, 0);
        e.upload.as_mut_ptr()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn accept_asset() -> bool {
    ENGINE.with_borrow_mut(|e| {
        if SIZES.get(e.stage) != Some(&e.upload.len()) {
            return false;
        }
        let data = std::mem::take(&mut e.upload);
        match e.stage {
            0 => e.acoustic = data,
            1 => {
                let Ok(m) = Models::load(Files {
                    asr: &e.acoustic,
                    vad: &data,
                }) else {
                    return false;
                };
                // One model lives for the lifetime of this WebAssembly instance.
                e.models = Some(Box::leak(Box::new(m)));
                e.acoustic = Vec::new();
            }
            _ => {
                if !crate::model::rescore64::load(e.stage, data) {
                    return false;
                }
            }
        }
        e.stage += 1;
        true
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn start_audio(quiet: u32) -> *mut f32 {
    ENGINE.with_borrow_mut(|e| {
        if e.stage != SIZES.len() {
            return std::ptr::null_mut();
        }
        e.decoder = Transcription::new(e.models.unwrap(), "en", 8).ok();
        if e.decoder.is_none() {
            return std::ptr::null_mut();
        }
        let decoder = e.decoder.as_mut().unwrap();
        decoder.quiet = quiet;
        if !e.terms.is_empty() {
            decoder.set_context_phrases(&terms(&e.terms), e.bonus);
        }
        e.pcm.resize(16000, 0.);
        e.text.clear();
        e.pcm.as_mut_ptr()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn push_audio(n: usize, last: bool) -> i32 {
    ENGINE.with_borrow_mut(|e| {
        let Some(dec) = &mut e.decoder else { return -1 };
        if n > e.pcm.len() || !e.pcm[..n].iter().all(|x| x.is_finite()) {
            return -1;
        }
        dec.push(&e.pcm[..n]);
        if last {
            dec.finish();
        }
        e.text.clear();
        for group in dec.by_ref() {
            if let (Some(first), Some(end)) = (group.first(), group.last()) {
                let _ = write!(&mut e.text, "{:.3}\t{:.3}\t", first.start, end.end);
                for (i, w) in group.iter().enumerate() {
                    if i > 0 && !w.join {
                        e.text.push(' ');
                    }
                    e.text.push_str(&w.text);
                }
                e.text.push('\n');
            }
        }
        if last {
            e.decoder = None;
        }
        e.text.len() as i32
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn segment_data() -> *const u8 {
    ENGINE.with_borrow(|e| e.text.as_ptr())
}

// Live sessions emit permanent words and a revisable suffix. Keep committed
// history in JS so the WASM instance only sends the current delta.
fn append_words(text: &mut String, words: &[crate::Word]) {
    for word in words {
        if !text.is_empty() && !word.join {
            text.push(' ');
        }
        text.push_str(&word.text);
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn start_live(quiet: u32) -> *mut f32 {
    ENGINE.with_borrow_mut(|e| {
        if e.stage != SIZES.len() {
            return std::ptr::null_mut();
        }
        let opt = crate::Options {
            beam: 8,
            low_cpu: true,
            decode_rtf: 0.16,
            ..Default::default()
        };
        let Ok(mut session) = crate::Session::new(e.models.unwrap(), "en", opt) else {
            return std::ptr::null_mut();
        };
        session.sensitivity = quiet;
        if !e.terms.is_empty() {
            session.set_context_phrases(&terms(&e.terms), e.bonus);
        }
        e.live = Some(session);
        e.pcm.resize(16000, 0.);
        e.pcm.as_mut_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn push_live(n: usize, last: bool) -> i32 {
    ENGINE.with_borrow_mut(|e| {
        let Some(dec) = &mut e.live else { return -1 };
        if n > e.pcm.len() || !e.pcm[..n].iter().all(|x| x.is_finite()) {
            return -1;
        }
        let mut events = dec.push(&e.pcm[..n]);
        if last {
            events.extend(dec.finish());
        }
        e.text.clear();
        for event in events {
            match event {
                crate::Event::Commit(ws) => {
                    e.text.push('C');
                    append_words(&mut e.text, &ws);
                }
                crate::Event::Replace(ws) => {
                    e.text.push('R');
                    append_words(&mut e.text, &ws);
                }
                crate::Event::Partial { open, tail } => {
                    e.text.push('P');
                    append_words(&mut e.text, &open);
                    append_words(&mut e.text, &tail);
                }
                _ => continue,
            }
            e.text.push('\n');
        }
        if last {
            e.live = None;
        }
        e.text.len() as i32
    })
}
