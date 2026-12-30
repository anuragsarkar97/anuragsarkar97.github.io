#!/bin/sh
# Run from anywhere. A local pinned upstream checkout may be passed as $1.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
if test "$#" -gt 0; then
  cp -R "$1/src" "$tmp/src"
else
  curl -fsSL https://codeload.github.com/dkaraush/tinyasr/tar.gz/c2e03f26442ab2e4b9e14c3919a85eede2f86d84 | tar xz -C "$tmp" --strip-components=1
fi
cd "$tmp/src"
patch -s context.rs < "$here/context.patch"
patch -s session.rs < "$here/session.patch"
patch -s file.rs < "$here/quiet.patch"
patch -s model.rs < "$here/loop.patch"
cp "$here/bridge.rs" "$here/rescore.rs" .
printf '\n#[allow(unsafe_code)] mod bridge;\n' >>lib.rs
rustc --edition=2024 --crate-type=cdylib --target wasm32-unknown-unknown --cfg 'feature="std"' -C opt-level=3 -C target-feature=+simd128 -C panic=abort -C lto=fat -C strip=symbols -o "$here/../../asr/english64.wasm" lib.rs
chmod 644 "$here/../../asr/english64.wasm"
python3 "$here/refresh.py"
