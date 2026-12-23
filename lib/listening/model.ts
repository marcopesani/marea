import { BANDS } from "./spectrum";
import weights from "./weights.json";

/** The model gives one probability per kind for each frame. */
export const KINDS = ["kick", "snare", "hat"] as const;
export type Kind = (typeof KINDS)[number];

type Layer = { scale: number; data: string };

function unpack({ scale, data }: Layer) {
  const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
  return Float32Array.from(new Int8Array(bytes.buffer), (value) => value * scale);
}

const load = (layer: { weight: Layer; bias: Layer }) => ({
  weight: unpack(layer.weight),
  bias: unpack(layer.bias),
});
const input = load(weights.input);
const hidden = weights.hidden.map(load);
const output = load(weights.output);
const DILATIONS = [1, 2, 4, 8];

/** One convolution over time. Values are stored frame after frame. */
function convolve(x: Float32Array, frames: number, { weight, bias }: typeof input, dilation = 1) {
  const outputs = bias.length;
  const inputs = x.length / frames;
  const width = weight.length / outputs / inputs;
  const y = new Float32Array(frames * outputs);
  for (let t = 0; t < frames; t++) {
    for (let o = 0; o < outputs; o++) {
      let sum = bias[o];
      for (let k = 0; k < width; k++) {
        const from = t + (k - (width - 1) / 2) * dilation;
        if (from < 0 || from >= frames) continue;
        for (let i = 0; i < inputs; i++) sum += weight[(o * inputs + i) * width + k] * x[from * inputs + i];
      }
      y[t * outputs + o] = sum;
    }
  }
  return y;
}

const relu = (value: number) => Math.max(0, value);
const sigmoid = (value: number) => 1 / (1 + Math.exp(-value));

/** For each frame, the probability that a kick, a snare or a hat starts there. */
export function startProbabilities(spectrum: Float32Array[]): Float32Array[] {
  const frames = spectrum.length;
  const x = new Float32Array(frames * BANDS * 2);
  spectrum.forEach((frame, t) =>
    frame.forEach((value, band) => {
      const before = spectrum[t - 2]?.[band] ?? value;
      x[t * BANDS * 2 + band] = (value + 2.5) / 1.5;
      x[t * BANDS * 2 + BANDS + band] = ((value - before) * 2) / 1.5;
    }),
  );

  let h = convolve(x, frames, input).map(relu);
  hidden.forEach((layer, i) => {
    const change = convolve(h, frames, layer, DILATIONS[i]);
    h = h.map((value, at) => value + relu(change[at]));
  });
  const y = convolve(h, frames, output).map(sigmoid);
  return spectrum.map((_, t) => y.subarray(t * KINDS.length, (t + 1) * KINDS.length));
}
