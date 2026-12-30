# English64-MR in V8

[Open the transcriber](https://anuragsarkar97.github.io/asr/) and try the LibriSpeech sample, choose an English recording, or record and stop. Recognition starts after recording stops. Only the app and model assets are fetched. The browser decodes the whole recording in memory, so long files need additional RAM.

## Run locally

Serve the repository root over localhost or HTTPS. The app needs a modern browser with module workers, WebAssembly SIMD, Web Audio, Web Crypto and gzip DecompressionStream. No backend, external JS, shared memory or cross-origin isolation is needed.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
# Visit http://127.0.0.1:8080/asr/
```

Use Node 22.12+ to run the included smoke test or transcribe raw little-endian 16 kHz mono float32 samples. The CLI reuses the same instance across recordings.

```sh
node scripts/asr/transcribe.mjs
ffmpeg -i recording.m4a -ar 16000 -ac 1 -f f32le clip.f32
node scripts/asr/transcribe.mjs clip.f32
```

Import [createRecognizer](../../asr/engine.js) and pass an async function that reads each asset by name into a Uint8Array. The returned function takes a mono 16 kHz Float32Array. It emits text, timed segments, audio duration, elapsed decode seconds and the WebAssembly linear memory size. That size excludes the JS heap, audio buffers and browser overhead. The timer excludes model loading and audio conversion.

## Rebuild

The static [asr directory](../../asr) already contains the weights and decoder. The five gzip files are content-addressed and verified against model.json before loading. The compressed assets total about 46 MB including the WASM module. Build from the repository root with a current stable Rust compiler.

```sh
rustup target add wasm32-unknown-unknown
sh scripts/asr/build.sh
node scripts/asr/transcribe.mjs
```

The build fetches the pinned TinyASR source or accepts a local checkout as its first argument. It applies the gated encoder loop, language rescoring and in-memory bridge. Each worker owns one model. Dropping the worker frees its memory. To regenerate the compressed assets from an original English64-MR release, run `python3 scripts/asr/pack.py /path/to/English64-MR`. Keep the manifest and referenced shards together. Changed model layouts also need corresponding sizes and decoder settings in the Rust sources.

See [model and data credits](../../asr/credits.txt) and the [TinyASR](../../asr/LICENSE-TinyASR.txt) and [Silero](../../asr/LICENSE-Silero.txt) licenses.
