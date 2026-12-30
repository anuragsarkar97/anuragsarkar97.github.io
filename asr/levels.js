// Raise low-level recordings toward -24 dBFS RMS, with 3 dB of peak headroom.
export function boost(pcm) {
  let peak = 0, energy = 0;
  for (const x of pcm) {
    peak = Math.max(peak, Math.abs(x));
    energy += x * x;
  }
  const rms = Math.sqrt(energy / pcm.length);
  if (!rms || rms >= 0.02) return 1;
  const gain = Math.max(1, Math.min(63, 0.063 / rms, 0.70 / peak));
  for (let i = 0; i < pcm.length; i++) pcm[i] *= gain;
  return gain;
}
