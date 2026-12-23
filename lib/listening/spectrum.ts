/** The model was trained at this rate, so recordings are converted to it first. */
export const SAMPLE_RATE = 48000;
/** One frame of the spectrum every 256 samples (5.3 ms). */
export const HOP = 256;
export const BANDS = 40;

const SIZE = 1024;
const LOWEST_HZ = 40;
const HIGHEST_HZ = 16000;
const SILENCE = 1e-5;

const hann = Float32Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
const hannEnergy = hann.reduce((sum, w) => sum + w * w, 0);

const toMel = (hz: number) => 2595 * Math.log10(1 + hz / 700);
const toHz = (mel: number) => 700 * (10 ** (mel / 2595) - 1);

/** Triangular mel bands, each with a total weight of 1. */
const bands = Array.from({ length: BANDS }, (_, band) => {
  const step = (toMel(HIGHEST_HZ) - toMel(LOWEST_HZ)) / (BANDS + 1);
  const [low, middle, high] = [0, 1, 2].map((i) => toHz(toMel(LOWEST_HZ) + (band + i) * step));
  const hz = Array.from({ length: SIZE / 2 + 1 }, (_, bin) => (bin * SAMPLE_RATE) / SIZE);
  const weights = hz.flatMap((f, bin) => {
    const weight = Math.min((f - low) / (middle - low), (high - f) / (high - middle));
    return weight > 0 ? [{ bin, weight }] : [];
  });
  // The lowest bands can be narrower than one bin.
  if (!weights.length) return [{ bin: Math.round((middle * SIZE) / SAMPLE_RATE), weight: 1 }];
  const total = weights.reduce((sum, { weight }) => sum + weight, 0);
  return weights.map(({ bin, weight }) => ({ bin, weight: weight / total }));
});

/** In-place radix-2 FFT. */
function fft(re: Float32Array, im: Float32Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    for (let k = 0; k < size / 2; k++) {
      const cos = Math.cos((2 * Math.PI * k) / size);
      const sin = -Math.sin((2 * Math.PI * k) / size);
      for (let a = k; a < n; a += size) {
        const b = a + size / 2;
        const r = re[b] * cos - im[b] * sin;
        const i = re[b] * sin + im[b] * cos;
        re[b] = re[a] - r;
        im[b] = im[a] - i;
        re[a] += r;
        im[a] += i;
      }
    }
  }
}

/** Log-mel spectrum, one Float32Array of BANDS values per frame. Frame i is centred on sample i * HOP. */
export function spectrum(samples: Float32Array): Float32Array[] {
  // A loudness that ignores single clicks, so quiet and loud recordings look the same.
  const loudness = samples.map(Math.abs).sort()[Math.floor(samples.length * 0.999)] + 1e-6;
  const re = new Float32Array(SIZE);
  const im = new Float32Array(SIZE);

  return Array.from({ length: Math.floor(samples.length / HOP) + 1 }, (_, frame) => {
    const from = frame * HOP - SIZE / 2;
    for (let i = 0; i < SIZE; i++) re[i] = ((samples[from + i] ?? 0) / loudness) * hann[i];
    im.fill(0);
    fft(re, im);
    return Float32Array.from(bands, (band) => {
      const power = band.reduce((sum, { bin, weight }) => sum + weight * (re[bin] ** 2 + im[bin] ** 2), 0);
      return Math.log10(power / hannEnergy + SILENCE);
    });
  });
}
