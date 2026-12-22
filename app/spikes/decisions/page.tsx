"use client";

import { useRef, useState } from "react";
import { type Decision, questions } from "@/lib/decision";
import { encodeWav, MAX_SECONDS, SAMPLE_RATE } from "@/lib/wav";

// The model returns its probabilities in a random order.
const routes = Object.keys(questions.route.criteria) as Decision["route"]["choice"][];

type Status = "idle" | "recording" | "deciding";
type Result = { decision: Decision; milliseconds: number };

const buttonLabels: Record<Status, string> = {
  idle: "Record a sound",
  recording: "Stop",
  deciding: "Deciding…",
};

function nextStep({ route, action, target }: Decision) {
  const steps = {
    beatbox: "Fixed code: find the drum hits",
    melody: "Fixed code: find the notes",
    control: `Fixed code: ${action.choice}, track: ${target.choice}`,
    creative: "LLM: generate the change",
    ignore: "Do nothing",
  };
  return steps[route.choice];
}

async function toWav(recording: Blob) {
  // Decoding in a 16 kHz context also converts the sample rate.
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await context.decodeAudioData(await recording.arrayBuffer());
  return encodeWav(audio.getChannelData(0));
}

async function decide(recording: Blob): Promise<Result> {
  const body = await toWav(recording);
  const start = performance.now();
  const response = await fetch("/api/decide", { method: "POST", body });
  if (!response.ok) throw new Error(await response.text());
  const decision: Decision = await response.json();
  return { decision, milliseconds: Math.round(performance.now() - start) };
}

export default function Decisions() {
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState<string>();
  const recorder = useRef<MediaRecorder>(null);

  async function record() {
    setError(undefined);
    try {
      // Noise suppression is made for speech and can remove beatbox sounds.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, noiseSuppression: false },
      });
      const current = new MediaRecorder(stream);
      const timer = setTimeout(() => current.stop(), MAX_SECONDS * 1000);
      current.onstop = () => {
        clearTimeout(timer);
        stream.getTracks().forEach((track) => track.stop());
      };
      current.ondataavailable = async ({ data }) => {
        setStatus("deciding");
        try {
          setResult(await decide(data));
        } catch {
          setError("No decision for this sound. Please try again.");
        }
        setStatus("idle");
      };
      current.start();
      recorder.current = current;
      setStatus("recording");
    } catch {
      setError("The microphone is not available. Please allow it and try again.");
    }
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col items-start gap-6 p-8">
      <h1 className="text-3xl font-bold">What did you just do?</h1>
      <p>
        Beatbox, hum, or say something like “mute the drums” or “make it techno”. The recording
        goes to Gemini Decision 2, through OpenRouter, and Marea does not store it. The limit is{" "}
        {MAX_SECONDS} seconds.
      </p>
      <button
        className="rounded-full bg-black px-5 py-2 text-white disabled:opacity-50"
        disabled={status === "deciding"}
        onClick={() => (status === "recording" ? recorder.current?.stop() : record())}
      >
        {buttonLabels[status]}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <section aria-live="polite" className="flex w-full flex-col gap-4">
          <h2 className="text-2xl font-bold">{result.decision.route.choice}</h2>
          <p>
            {nextStep(result.decision)} ({result.milliseconds} ms)
          </p>
          <ul className="flex flex-col gap-2">
            {routes.map((route) => {
              const probability = result.decision.route.probabilities[route];
              return (
                <li key={route} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-3">
                  <span>{route}</span>
                  <progress aria-label={route} className="w-full" value={probability} />
                  <span className="text-right tabular-nums">{Math.round(probability * 100)}%</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </main>
  );
}
