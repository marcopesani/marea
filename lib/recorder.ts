import { encodeWav, MAX_SECONDS, SAMPLE_RATE } from "./wav";

async function toWav(recording: Blob) {
  // Decoding in a 16 kHz context also converts the sample rate.
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await context.decodeAudioData(await recording.arrayBuffer());
  return encodeWav(audio.getChannelData(0));
}

/** Opens the microphone. The clip is ready after `stop`, or after MAX_SECONDS. */
export async function recordClip() {
  // Noise suppression is made for speech and can remove beatbox sounds.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, noiseSuppression: false },
  });
  const recorder = new MediaRecorder(stream);
  const timer = setTimeout(() => recorder.stop(), MAX_SECONDS * 1000);
  const recording = new Promise<Blob>((resolve) => {
    recorder.ondataavailable = ({ data }) => resolve(data);
  });
  recorder.onstop = () => {
    clearTimeout(timer);
    stream.getTracks().forEach((track) => track.stop());
  };
  recorder.start();
  return { stop: () => recorder.stop(), ended: recording.then(() => {}), wav: recording.then(toWav) };
}
