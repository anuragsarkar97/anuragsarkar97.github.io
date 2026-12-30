// English64-MR, single-threaded WASM SIMD inference. No file or host dependencies.
pub(crate) mod rescore64 {
    use super::{Hyp, Token};
    use std::{collections::BTreeMap, sync::OnceLock};
    static GATE: OnceLock<Vec<f32>> = OnceLock::new();
    static NEURAL: OnceLock<Vec<f32>> = OnceLock::new();
    static LANGUAGE: OnceLock<LM> = OnceLock::new();

    fn affine(x: &[f32], w: &[f32], bias: &[f32]) -> Vec<f32> {
        assert_eq!(w.len(), x.len() * bias.len());
        w.chunks_exact(x.len())
            .zip(bias)
            .map(|(row, b)| {
                let mut sums = [0.0f32; 8];
                for (r, v) in row.chunks_exact(8).zip(x.chunks_exact(8)) {
                    for j in 0..8 {
                        sums[j] += r[j] * v[j];
                    }
                }
                sums.iter().sum::<f32>() + b
            })
            .collect()
    }
    fn floats(raw: &[u8]) -> Vec<f32> {
        raw.chunks_exact(4)
            .map(|x| f32::from_le_bytes(x.try_into().unwrap()))
            .collect()
    }
    pub fn gate() -> Option<&'static [f32]> {
        GATE.get().map(|g| g.as_slice())
    }
    pub fn load(id: usize, raw: Vec<u8>) -> bool {
        match id {
            2 => GATE.set(floats(&raw)).is_ok(),
            3 => NEURAL.set(floats(&raw)).is_ok(),
            4 => {
                let read =
                    |i: usize| u32::from_le_bytes(raw[i..i + 4].try_into().unwrap()) as usize;
                let (vocab, bi, tri) = (read(0), read(4), read(8));
                if (vocab, bi, tri) != (131072, 1450000, 920000) {
                    return false;
                }
                LANGUAGE
                    .set(LM {
                        nn: NEURAL.get().unwrap(),
                        words: raw,
                        vocab,
                        bi,
                        tri,
                        weights: [0.24, 0.08, 0.96, 0.40],
                    })
                    .is_ok()
            }
            _ => false,
        }
    }
    struct LM {
        nn: &'static [f32],
        words: Vec<u8>,
        vocab: usize,
        bi: usize,
        tri: usize,
        weights: [f32; 4],
    }
    fn u64at(bytes: &[u8], i: usize) -> u64 {
        u64::from_le_bytes(bytes[i..i + 8].try_into().unwrap())
    }
    fn f32at(bytes: &[u8], i: usize) -> f32 {
        f32::from_le_bytes(bytes[i..i + 4].try_into().unwrap())
    }
    impl LM {
        fn distribution(&self, ctx: &[u32; 5]) -> Vec<f32> {
            let (emb, rest) = self.nn.split_at(1056 * 64);
            let (w1, rest) = rest.split_at(192 * 320);
            let (b1, rest) = rest.split_at(192);
            let (w2, b2) = rest.split_at(1056 * 192);
            let mut x = [0f32; 320];
            for (i, &v) in ctx.iter().enumerate() {
                let j = v as usize * 64;
                x[64 * i..64 * i + 64].copy_from_slice(&emb[j..j + 64]);
            }
            let mut h = affine(&x, w1, b1);
            h.iter_mut().for_each(|v| *v = v.max(0.));
            let mut z = affine(&h, w2, b2);
            let m = z.iter().copied().fold(f32::MIN, f32::max);
            let lse = crate::kernels::log_sum_exp(&z, m);
            z.iter_mut().for_each(|v| *v -= lse);
            z
        }
        fn find(
            &self,
            start: usize,
            mut end: usize,
            key: u64,
            shift: usize,
        ) -> Option<(usize, u64)> {
            let mut lo = 0;
            while lo < end {
                let mid = (lo + end) / 2;
                let raw = u64at(&self.words, start + 8 * mid);
                let val = raw >> shift;
                if key == val {
                    return Some((mid, raw));
                }
                if key > val { lo = mid + 1 } else { end = mid }
            }
            None
        }
        fn score_words(&self, s: &str) -> (f32, usize) {
            let mut score = 0f32;
            let (mut a, mut b, mut n) = (0u64, 0u64, 0usize);
            let offset = 12 + 16 * self.vocab;
            let lower = s.to_ascii_lowercase().replace(['\'', '’'], "");
            for w in lower
                .split(|c: char| !c.is_ascii_alphanumeric())
                .filter(|s| !s.is_empty())
            {
                let hash = w.bytes().fold(14695981039346656037u64, |v, b| {
                    (v ^ (b as u64)).wrapping_mul(1099511628211)
                });
                let id = self.find(12, self.vocab, hash, 0).map_or(0, |x| x.0 as u64);
                let pair = (b << 17) | id;
                let hit = if a > 0 {
                    self.find(offset + 8 * self.bi, self.tri, (a << 34) | pair, 13)
                } else {
                    None
                };
                score +=
                    if let Some((_, raw)) = hit.or_else(|| self.find(offset, self.bi, pair, 13)) {
                        -((raw & 8191) as f32) / 256.
                    } else {
                        f32at(&self.words, 12 + 8 * self.vocab + 4 * id as usize)
                            + f32at(&self.words, 12 + 12 * self.vocab + 4 * b as usize)
                    };
                a = b;
                b = id;
                n += 1;
            }
            (score, n)
        }
    }
    pub fn best(pieces: &[String], done: &[Hyp]) -> Vec<Token> {
        let lm = LANGUAGE.get().unwrap();
        let mut hyps: Vec<_> = done.iter().collect();
        hyps.sort_by(|a, b| b.logp.total_cmp(&a.logp));
        hyps.truncate(16);
        let mut cache = BTreeMap::new();
        let mut best = f32::NEG_INFINITY;
        let mut result = None;
        for h in hyps {
            let mut state = [0u32; 5];
            let mut neural = 0f32;
            let mut count = 0;
            for t in h.toks.iter().filter(|x| x.id > 2 && x.id != 12) {
                let scores = cache
                    .entry(state)
                    .or_insert_with(|| lm.distribution(&state));
                neural += scores[t.id as usize];
                state.rotate_left(1);
                state[4] = t.id;
                count += 1;
            }
            let text = crate::text::words(pieces, &h.toks, 0.)
                .into_iter()
                .map(|x| x.w)
                .collect::<Vec<_>>()
                .join(" ");
            let (word, n) = lm.score_words(&text);
            let [w, l, wb, tb] = lm.weights;
            let score = h.logp + w * word + l * neural + wb * n as f32 + tb * count as f32;
            if score > best {
                best = score;
                result = Some(h);
            }
        }
        result.map(|h| h.toks.clone()).unwrap_or_default()
    }
}
