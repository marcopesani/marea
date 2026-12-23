import * as Tone from "tone";
import type { Settings } from "../../types";
import { voices } from "../voices";

export default function build(settings: Settings) {
  const options = { dampening: Number(settings.dampening), resonance: Number(settings.ring) };
  return voices(6, Number(settings.volume), () => new Tone.PluckSynth(options));
}
