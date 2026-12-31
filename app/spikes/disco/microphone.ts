// TypeScript does not know the Web Speech API yet, so these are the parts in use.
type Recognition = EventTarget & {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(track?: MediaStreamTrack): void;
  abort(): void;
  onspeechstart: (() => void) | null;
  onresult: ((event: { resultIndex: number; results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type SpeechWindow = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

type Handlers = {
  now: () => number;
  /** Words that can still change. */
  onHearing: (text: string) => void;
  onPrompt: (text: string, promptStartMs: number) => void;
  onStop: (problem?: string) => void;
};

const PROBLEMS: Record<string, string> = {
  "not-allowed": "The microphone is blocked. Allow it for this page and try again.",
  "service-not-allowed": "This browser does not allow speech recognition here.",
  "audio-capture": "No microphone was found.",
  network: "The speech service of the browser did not answer.",
};

/** Listens without a break and sends each sentence as one prompt. Returns a function that stops it. */
export async function listen({ now, onHearing, onPrompt, onStop }: Handlers) {
  const { SpeechRecognition, webkitSpeechRecognition } = window as unknown as SpeechWindow;
  const Recognizer = SpeechRecognition ?? webkitSpeechRecognition;
  if (!Recognizer) {
    onStop("This browser has no speech recognition. Use Chrome, Edge or Safari, or type the command.");
    return;
  }
  // Echo cancellation takes the music of the speakers out of the microphone.
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } }).catch(() => undefined);
  if (!stream) {
    onStop(PROBLEMS["not-allowed"]);
    return;
  }

  const recognition = new Recognizer();
  recognition.lang = "en-US";
  recognition.continuous = true;
  recognition.interimResults = true;

  let listening = true;
  let startedMs: number | undefined;
  function stop(problem?: string) {
    if (!listening) return;
    listening = false;
    recognition.abort();
    stream!.getTracks().forEach((track) => track.stop());
    onStop(problem);
  }
  // Browsers that cannot listen to a track ignore it and open the microphone themselves.
  const start = () => recognition.start(stream.getAudioTracks()[0]);

  recognition.onspeechstart = () => {
    startedMs ??= now();
  };
  recognition.onresult = ({ resultIndex, results }) => {
    for (const result of [...results].slice(resultIndex)) {
      startedMs ??= now();
      const text = result[0].transcript.trim();
      onHearing(result.isFinal ? "" : text);
      if (!result.isFinal) continue;
      if (text) onPrompt(text, startedMs);
      startedMs = undefined;
    }
  };
  recognition.onerror = ({ error }) => {
    if (error in PROBLEMS) stop(PROBLEMS[error]);
  };
  // The browser ends after a long silence. Go on until the person stops it.
  recognition.onend = () => {
    startedMs = undefined;
    if (listening) start();
  };
  start();
  return () => stop();
}
