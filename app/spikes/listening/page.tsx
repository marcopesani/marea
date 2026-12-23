"use client";

import { useEffect, useRef, useState } from "react";
import * as Tone from "tone";
import { type Beat, toBeats } from "@/lib/listening/beat";
import { findHits, type Hit } from "@/lib/listening/hits";
import { KINDS } from "@/lib/listening/model";
import { type Player, playLoop, type Version } from "./player";
import { type Recorder, startRecording } from "./record";
import { colors, Waveform } from "./waveform";

const MAX_SECONDS = 20;

const versions: Record<Version, string> = {
  recording: "Your recording",
  voice: "Rebuilt with your sounds",
  drums: "Rebuilt with drums",
};
const buttonLabels = { idle: "Record a beat", recording: "Stop", listening: "Listening…" };

type Take = { recording: AudioBuffer; hits: Hit[]; aligned: Beat; played: Beat };

export default function Listening() {
  const [status, setStatus] = useState<keyof typeof buttonLabels>("idle");
  const [message, setMessage] = useState<string>();
  const [take, setTake] = useState<Take>();
  const [length, setLength] = useState(0);
  const [version, setVersion] = useState<Version>("voice");
  const [onTheBeat, setOnTheBeat] = useState(true);
  const [playing, setPlaying] = useState(false);
  const recorder = useRef<Recorder>(null);
  const player = useRef<Player>(null);
  const playhead = useRef<SVGLineElement>(null);

  // Next.js hides a page when someone leaves it, so the microphone must be closed here.
  useEffect(() => () => recorder.current?.stop(), []);

  const beat = onTheBeat ? take?.aligned : take?.played;

  useEffect(() => {
    if (!playing || !take || !beat) return;
    const current = playLoop(take.recording, beat, length, "voice");
    player.current = current;
    let frame = requestAnimationFrame(function draw() {
      const x = (current.position() / take.recording.duration) * 100;
      playhead.current?.setAttribute("x1", `${x}%`);
      playhead.current?.setAttribute("x2", `${x}%`);
      frame = requestAnimationFrame(draw);
    });
    return () => {
      cancelAnimationFrame(frame);
      current.stop();
    };
  }, [playing, take, beat, length]);

  // Runs after the loop above has started, so a new loop keeps the chosen version.
  useEffect(() => {
    if (playing) player.current?.choose(version);
  }, [version, playing, take, beat, length]);

  async function record() {
    setMessage(undefined);
    setPlaying(false);
    try {
      await Tone.start();
      recorder.current = await startRecording(MAX_SECONDS);
    } catch {
      setMessage("The microphone is not available. Please allow it and try again.");
      return;
    }
    setStatus("recording");
    const recording = await recorder.current.clip;
    setStatus("listening");
    // Let the page show the new status before the work starts.
    await new Promise((resolve) => setTimeout(resolve, 50));
    const hits = findHits(recording.getChannelData(0));
    const beats = toBeats(hits);
    setStatus("idle");
    if (!beats) {
      setTake(undefined);
      setMessage("I found fewer than 3 hits. Please try again, a little closer to the microphone.");
      return;
    }
    setTake({ recording, hits, ...beats });
    setLength(beats.aligned.length);
    setPlaying(true);
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col items-start gap-6 p-8">
      <h1 className="text-3xl font-bold">Beatbox in, the same beat out</h1>
      <p>
        Beatbox for up to {MAX_SECONDS} seconds. Marea finds each hit, writes it as a note on the beat, and plays the
        notes in a loop. The recording stays in your browser.
      </p>
      <button
        className="rounded-full bg-black px-5 py-2 text-white disabled:opacity-50"
        disabled={status === "listening"}
        onClick={() => (status === "recording" ? recorder.current?.stop() : record())}
      >
        {buttonLabels[status]}
      </button>
      {message && <p role="alert">{message}</p>}
      {take && status === "idle" && (
        <section className="flex w-full flex-col gap-4">
          <Waveform recording={take.recording} hits={take.hits} playhead={playhead} />
          <ul className="flex flex-wrap gap-4">
            {KINDS.map((kind) => (
              <li key={kind} style={{ color: colors[kind] }}>
                {kind}: {take.hits.filter((hit) => hit.kind === kind).length}
              </li>
            ))}
            <li>{Math.round(take.aligned.tempo)} beats per minute</li>
          </ul>
          <fieldset className="flex flex-wrap gap-4">
            <legend className="mb-2 font-bold">What you hear</legend>
            {(Object.keys(versions) as Version[]).map((name) => (
              <label key={name} className="flex items-center gap-2">
                <input type="radio" name="version" checked={version === name} onChange={() => setVersion(name)} />
                {versions[name]}
              </label>
            ))}
          </fieldset>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={onTheBeat} onChange={() => setOnTheBeat(!onTheBeat)} />
            Move the rebuilt notes onto the beat
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button className="rounded-full border px-4 py-1" onClick={() => setPlaying(!playing)}>
              {playing ? "Stop the loop" : "Play the loop"}
            </button>
            <button
              aria-label="One beat shorter"
              className="rounded-full border px-3 py-1 disabled:opacity-50"
              disabled={length === 1}
              onClick={() => setLength(length - 1)}
            >
              −
            </button>
            <span>Loop: {length} beats</span>
            <button
              aria-label="One beat longer"
              className="rounded-full border px-3 py-1"
              onClick={() => setLength(length + 1)}
            >
              +
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
