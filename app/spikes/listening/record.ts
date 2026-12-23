import { SAMPLE_RATE } from "@/lib/listening/spectrum";

/** The microphone can hear the click on the button at both ends. */
const CLICK_SECONDS = 0.15;

export type Recorder = { stop: () => void; clip: Promise<AudioBuffer> };

/** Records the microphone with no voice processing, which would remove parts of mouth drums. */
export async function startRecording(maxSeconds: number): Promise<Recorder> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 256_000 });
  const data = new Promise<Blob>((resolve) => {
    recorder.ondataavailable = (event) => resolve(event.data);
  });
  const stop = () => {
    if (recorder.state === "recording") recorder.stop();
  };
  const timer = setTimeout(stop, maxSeconds * 1000);
  recorder.onstop = () => {
    clearTimeout(timer);
    stream.getTracks().forEach((track) => track.stop());
  };
  recorder.start();
  return { stop, clip: data.then(decode) };
}

async function decode(recording: Blob) {
  // Decoding in this context also converts the sample rate.
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const samples = (await context.decodeAudioData(await recording.arrayBuffer())).getChannelData(0);
  const click = CLICK_SECONDS * SAMPLE_RATE;
  const kept = samples.slice(click, Math.max(click + 1, samples.length - click));
  const clip = new AudioBuffer({ length: kept.length, sampleRate: SAMPLE_RATE });
  clip.copyToChannel(kept, 0);
  return clip;
}
