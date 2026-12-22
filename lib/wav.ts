export const SAMPLE_RATE = 16000;
export const MAX_SECONDS = 8;

const HEADER_BYTES = 44;
const BYTE_RATE = SAMPLE_RATE * 2;
export const MAX_WAV_BYTES = HEADER_BYTES + MAX_SECONDS * BYTE_RATE;

/** Encodes mono samples as 16-bit PCM, cut at MAX_SECONDS. */
export function encodeWav(samples: Float32Array): ArrayBuffer {
  const clip = samples.subarray(0, MAX_SECONDS * SAMPLE_RATE);
  const dataBytes = clip.length * 2;
  const view = new DataView(new ArrayBuffer(HEADER_BYTES + dataBytes));
  const text = (offset: number, value: string) =>
    [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));

  text(0, "RIFF");
  view.setUint32(4, HEADER_BYTES - 8 + dataBytes, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, BYTE_RATE, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, dataBytes, true);
  clip.forEach((sample, i) =>
    view.setInt16(HEADER_BYTES + i * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true),
  );
  return view.buffer;
}

/** True only for clips made by encodeWav, so nobody can send long compressed audio. */
export function isOurWav(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength <= HEADER_BYTES || buffer.byteLength > MAX_WAV_BYTES) return false;
  const view = new DataView(buffer);
  return (
    view.getUint32(0) === 0x52494646 && // "RIFF"
    view.getUint32(8) === 0x57415645 && // "WAVE"
    view.getUint16(20, true) === 1 &&
    view.getUint32(28, true) === BYTE_RATE
  );
}
