# English64-MR in V8

[Open live captions](https://anuragsarkar97.github.io/asr/) in desktop Chrome. The English speech model, WASM and optional noise filter download automatically on page load (about 49 MB). **Start listening** requests the microphone. **Tab audio** opens the browser share picker. Choose a tab and include audio. The app only records its audio track. Captions are provisional until Stop, when the file decoder checks the entire recording. Choose audio and drag-and-drop still work.

Open **Caption settings → Vocabulary** to choose the words that fit your meeting.

| Preset | Entries | Examples |
|---|---:|---|
| Distributed systems | 113 | Raft, Paxos, quorum, sharding, eventual consistency, Kafka, gRPC |
| Company names | 80 | Microsoft, NVIDIA, Databricks, Infosys, Flipkart, Razorpay |
| Engineering | 74 | Kubernetes, AWS, LLM, MLP |
| Workplace | 44 | Jira, Salesforce, SRE, SLA |
| My terms only | Up to 20 | Team names and personal aliases |

For a system design discussion, select **Distributed systems** and check **Include company names**. This option also works with Engineering and Workplace. The company list is a curated selection of global and Indian firms. The recognizer can still confuse similar names. Common words such as “apple” or “stripe” can occur in everyday speech, so the formatter leaves their casing to the decoder.

Engineering joins spelled letters such as “L L M” and “M L P”. Enable **Use AI short forms** to shorten complete phrases such as “large language models” to “LLMs”. Leave it off to keep full phrases as spoken.

You can also add up to 20 short names or aliases, one per line. Enter `Northstar = North Star` to use the preferred spelling on the left whenever the phrase on the right is recognized. Both spellings are passed to the decoder. Aliases use complete, case-insensitive matches and take priority over built-in formatting. These hints stay in the current tab. Use **Clear names** or reload the page to remove them. Selecting a vocabulary turns off vocal isolation for speech. Choosing **Off** restores the earlier isolation setting.

The WASM decoder uses these phrases during beam search for live revisions and file transcription. The boost values in [vocabulary.js](../../asr/vocabulary.js) were calibrated on synthetic speech. Vocabulary hints are off by default.

Pick a language for [on-device translation](https://developer.chrome.com/docs/ai/translator-api). Chrome manages these optional downloads. Translation support depends on the browser and language pair. It accepts English speech as input. Each new partial can change both captions and translation. No audio or transcript is sent to a translation server. The browser holds the recording locally for playback and retry until reset. Long recordings require extra memory.

The service worker is scoped to /asr/ and caches the shell for offline reload. A separate content-addressed Cache Storage store keeps the model. Each binary is checked before use. Corrupt entries are replaced individually. Browser storage can be evicted, and private sessions may retain only temporary copies. Clear site data to delete the saved assets. Translation packs are separate browser resources.

## Run locally

Serve the repository root over localhost or HTTPS. The app needs a modern browser with module workers, WebAssembly SIMD, Web Audio, Web Crypto and gzip DecompressionStream. No backend, external JS, shared memory or cross-origin isolation is needed.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
# Visit http://127.0.0.1:8080/asr/
```

Use Node 22.12+ to run the included smoke test or transcribe raw little-endian 16 kHz mono float32 samples. The CLI reuses the same instance across recordings.

```sh
node scripts/asr/transcribe.mjs
node scripts/asr/vocabulary-test.mjs
node scripts/asr/stream-test.mjs
ffmpeg -i recording.m4a -ar 16000 -ac 1 -f f32le clip.f32
node scripts/asr/transcribe.mjs clip.f32
```

Import [createRecognizer](../../asr/engine.js) and pass an async function that reads each asset by name into a Uint8Array. The returned function takes a mono 16 kHz Float32Array. It emits text, timed segments, audio duration, elapsed decode seconds and the WebAssembly linear memory size. That size excludes the JS heap, audio buffers and browser overhead. The timer excludes model loading and audio conversion.

## Rebuild

The static [asr directory](../../asr) already contains the weights and decoder. The five gzip files are content-addressed and verified against model.json before loading. The compressed assets total about 49 MB including the WASM module. Build from the repository root with a current stable Rust compiler and Python 3. After editing static assets run `python3 scripts/asr/refresh.py` to update the pinned binary hashes and shell cache version. The build script does this automatically. Close all existing ASR tabs before testing a new offline shell.

```sh
rustup target add wasm32-unknown-unknown
sh scripts/asr/build.sh
node scripts/asr/transcribe.mjs
node scripts/asr/vocabulary-test.mjs
```

The build fetches the pinned TinyASR source or accepts a local checkout as its first argument. It applies the gated encoder loop, language rescoring and in-memory bridge. Each worker owns one model. Dropping the worker frees its memory. To regenerate the compressed assets from an original English64-MR release, run `python3 scripts/asr/pack.py /path/to/English64-MR`. Keep the manifest and referenced shards together. Changed model layouts also need corresponding sizes and decoder settings in the Rust sources.

See [model and data credits](../../asr/credits.txt) and the [TinyASR](../../asr/LICENSE-TinyASR.txt) and [Silero](../../asr/LICENSE-Silero.txt) licenses.
