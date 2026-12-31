import type { Track } from "./song";

type Wave = { shape: OscillatorType; ratio: number; gain: number; cents?: number };
type Tone = {
  waves: Wave[];
  /** Seconds to the top, then seconds to fall to `sustain`. */
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  /** The filter goes from `open` to `rest` Hz. */
  filter: { open: number; rest: number; seconds: number; q?: number };
  /** One sine that bends the waves: the bell of an electric piano. */
  bell?: { ratio: number; depth: number; seconds: number };
  /** The turning speaker of an organ, or the vibrato of a player. */
  wobble?: { hz: number; cents: number; volume: number };
  gain: number;
};
type Drum = {
  body?: { from: number; to: number; seconds: number; decay: number; gain: number };
  ring?: { pitches: number[]; decay: number; gain: number };
  noise?: { type: BiquadFilterType; hz: number; q: number; decay: number; gain: number; bursts?: number[] };
};

const sine = (ratio: number, gain: number): Wave => ({ shape: "sine", ratio, gain });
const saw = (gain: number, cents = 0, ratio = 1): Wave => ({ shape: "sawtooth", ratio, gain, cents });

const TONES: Record<string, Tone> = {
  "electric piano": {
    waves: [sine(1, 1), sine(2, 0.12)],
    attack: 0.002, decay: 0.7, sustain: 0.15, release: 0.12,
    filter: { open: 7000, rest: 3500, seconds: 0.3 },
    bell: { ratio: 1, depth: 1.9, seconds: 0.25 },
    wobble: { hz: 4.5, cents: 0, volume: 0.12 },
    gain: 0.2,
  },
  piano: {
    waves: [{ shape: "triangle", ratio: 1, gain: 0.8 }, saw(0.4, 3), saw(0.4, -3), saw(0.35, 0, 2)],
    attack: 0.002, decay: 0.5, sustain: 0.1, release: 0.08,
    filter: { open: 9000, rest: 2600, seconds: 0.18 },
    gain: 0.21,
  },
  organ: {
    waves: [sine(0.5, 0.5), sine(1, 0.6), sine(1.5, 0.35), sine(2, 0.4), sine(3, 0.18), sine(4, 0.2)],
    attack: 0.004, decay: 0.05, sustain: 0.85, release: 0.04,
    filter: { open: 6500, rest: 5000, seconds: 0.05 },
    wobble: { hz: 6.6, cents: 9, volume: 0.22 },
    gain: 0.13,
  },
  strings: {
    waves: [saw(0.4, -9), saw(0.4, 8), saw(0.35, 2, 2), saw(0.2, -5, 2)],
    attack: 0.04, decay: 0.3, sustain: 0.75, release: 0.2,
    filter: { open: 4200, rest: 3000, seconds: 0.4 },
    wobble: { hz: 5.4, cents: 6, volume: 0 },
    gain: 0.12,
  },
  synth: {
    waves: [saw(0.5, -7), saw(0.5, 7), { shape: "square", ratio: 0.5, gain: 0.25 }],
    attack: 0.005, decay: 0.25, sustain: 0.55, release: 0.12,
    filter: { open: 5200, rest: 1900, seconds: 0.22, q: 3 },
    wobble: { hz: 5.5, cents: 8, volume: 0 },
    gain: 0.18,
  },
  brass: {
    waves: [saw(0.5, -5), saw(0.5, 5), saw(0.25, 0, 0.5)],
    attack: 0.025, decay: 0.2, sustain: 0.7, release: 0.09,
    filter: { open: 4600, rest: 2400, seconds: 0.16, q: 1.5 },
    gain: 0.19,
  },
  flute: {
    waves: [sine(1, 1), sine(2, 0.22), sine(3, 0.06)],
    attack: 0.04, decay: 0.2, sustain: 0.85, release: 0.1,
    filter: { open: 4000, rest: 3000, seconds: 0.2 },
    wobble: { hz: 5, cents: 14, volume: 0.1 },
    gain: 0.3,
  },
  "finger bass": {
    waves: [{ shape: "triangle", ratio: 1, gain: 0.9 }, saw(0.4), sine(1, 0.4)],
    attack: 0.003, decay: 0.35, sustain: 0.45, release: 0.04,
    filter: { open: 1600, rest: 420, seconds: 0.12, q: 2 },
    gain: 0.5,
  },
  "synth bass": {
    waves: [saw(0.6), { shape: "square", ratio: 1, gain: 0.4, cents: 6 }, sine(1, 0.4)],
    attack: 0.002, decay: 0.2, sustain: 0.5, release: 0.03,
    filter: { open: 2600, rest: 350, seconds: 0.1, q: 8 },
    gain: 0.38,
  },
  "slap bass": {
    waves: [saw(0.6), { shape: "triangle", ratio: 1, gain: 0.7 }, sine(5, 0.05)],
    attack: 0.001, decay: 0.18, sustain: 0.35, release: 0.03,
    filter: { open: 6000, rest: 700, seconds: 0.07, q: 4 },
    gain: 0.42,
  },
};

const DRUMS: Record<string, Drum> = {
  kick: {
    body: { from: 170, to: 48, seconds: 0.045, decay: 0.24, gain: 0.95 },
    noise: { type: "bandpass", hz: 3200, q: 0.8, decay: 0.008, gain: 0.35 },
  },
  clap: {
    body: { from: 240, to: 180, seconds: 0.03, decay: 0.07, gain: 0.22 },
    noise: { type: "bandpass", hz: 1700, q: 0.9, decay: 0.12, gain: 0.75, bursts: [0, 0.011, 0.022] },
  },
  hats: { noise: { type: "highpass", hz: 7800, q: 0.7, decay: 0.035, gain: 0.4 } },
  tambourine: {
    ring: { pitches: [5230, 6470, 7910, 9340], decay: 0.05, gain: 0.05 },
    noise: { type: "bandpass", hz: 9200, q: 1.6, decay: 0.055, gain: 0.55 },
  },
};

/** How loud, how far to the side and how much room each track gets. */
const MIX: Record<Track, { gain: number; pan: number; room: number }> = {
  kick: { gain: 0.75, pan: 0, room: 0 },
  clap: { gain: 0.9, pan: 0.05, room: 0.18 },
  hats: { gain: 1, pan: 0.25, room: 0.03 },
  tambourine: { gain: 0.95, pan: -0.35, room: 0.1 },
  bass: { gain: 0.55, pan: 0, room: 0 },
  harmony: { gain: 0.85, pan: -0.12, room: 0.22 },
  lead: { gain: 0.75, pan: 0.12, room: 0.3 },
};

const FADE_SECONDS = 0.005;
const SILENCE = 0.0001;

/** The same noise in every run, so two renders can be compared sample by sample. */
function noiseBuffer(context: BaseAudioContext, seconds: number, channels: number, shape: (at: number) => number) {
  const buffer = context.createBuffer(channels, seconds * context.sampleRate, context.sampleRate);
  let seed = 1;
  for (let channel = 0; channel < channels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 48271) % 2147483647;
      data[i] = ((seed / 2147483647) * 2 - 1) * shape(i / data.length);
    }
  }
  return buffer;
}

export type Voice = {
  /** Fades out at `time`. A voice that has not started yet is never heard. */
  stop(time: number): void;
};

export type Band = ReturnType<typeof createBand>;

/** All instruments and the mixer. It has no memory of the song. */
export function createBand(context: BaseAudioContext) {
  const noise = noiseBuffer(context, 2, 1, () => 1);
  const output = context.createGain();
  output.gain.value = 0.8;
  // A soft curve and not a compressor: a compressor would play everything 6 ms late.
  const glue = context.createWaveShaper();
  glue.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 1.6) / Math.tanh(1.6));
  glue.connect(output);
  const room = context.createConvolver();
  room.buffer = noiseBuffer(context, 1.4, 2, (at) => (1 - at) ** 4);
  room.connect(glue);

  const buses = Object.fromEntries(
    Object.entries(MIX).map(([track, { gain, pan, room: amount }]) => {
      const bus = context.createGain();
      bus.gain.value = gain;
      const side = context.createStereoPanner();
      side.pan.value = pan;
      const send = context.createGain();
      send.gain.value = amount;
      bus.connect(side).connect(glue);
      side.connect(send).connect(room);
      return [track, bus];
    }),
  ) as Record<Track, GainNode>;

  /** One place to end a note early, for every instrument. */
  function startVoice(track: Track, start: number, end: number, sources: AudioScheduledSourceNode[], sound: AudioNode) {
    const gate = context.createGain();
    sound.connect(gate).connect(buses[track]);
    for (const source of sources) source.stop(end);
    return {
      stop(time: number) {
        if (time <= start) return gate.disconnect();
        gate.gain.setValueAtTime(1, time);
        gate.gain.linearRampToValueAtTime(0, time + FADE_SECONDS);
      },
    };
  }

  function oscillator(shape: OscillatorType, hz: number, time: number, cents = 0) {
    const source = context.createOscillator();
    source.type = shape;
    source.frequency.value = hz;
    source.detune.value = cents;
    source.start(time);
    return source;
  }

  function level(value: number) {
    const gain = context.createGain();
    gain.gain.value = value;
    return gain;
  }

  /** A hit that starts at once and dies away. */
  function strike(value: number, time: number, decay: number) {
    const gain = level(0);
    gain.gain.setValueAtTime(value, time);
    gain.gain.exponentialRampToValueAtTime(SILENCE, time + decay * 4);
    return gain;
  }

  function playTone(track: Track, tone: Tone, time: number, seconds: number, pitch: number, loudness: number) {
    const hz = 440 * 2 ** ((pitch - 69) / 12);
    const off = time + seconds;
    const amp = level(0);
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(tone.gain * loudness, time + tone.attack);
    amp.gain.setTargetAtTime(tone.gain * loudness * tone.sustain, time + tone.attack, tone.decay / 3);
    amp.gain.setTargetAtTime(0, Math.max(off, time + tone.attack), tone.release / 3);

    const filter = context.createBiquadFilter();
    filter.Q.value = tone.filter.q ?? 0.5;
    filter.frequency.setValueAtTime(tone.filter.open * (0.4 + 0.6 * loudness), time);
    filter.frequency.setTargetAtTime(tone.filter.rest, time, tone.filter.seconds);
    filter.connect(amp);

    const waves = tone.waves.map(({ shape, ratio, gain, cents }) => {
      const wave = oscillator(shape, hz * ratio, time, cents);
      wave.connect(level(gain)).connect(filter);
      return wave;
    });
    const helpers: OscillatorNode[] = [];
    if (tone.bell) {
      const bell = oscillator("sine", hz * tone.bell.ratio, time);
      const depth = strike(hz * tone.bell.depth * loudness, time, tone.bell.seconds);
      bell.connect(depth);
      waves.forEach((wave) => depth.connect(wave.frequency));
      helpers.push(bell);
    }
    if (tone.wobble) {
      const wobble = oscillator("sine", tone.wobble.hz, time);
      const cents = level(tone.wobble.cents);
      wobble.connect(cents);
      waves.forEach((wave) => cents.connect(wave.detune));
      wobble.connect(level(tone.wobble.volume * tone.gain * loudness)).connect(amp.gain);
      helpers.push(wobble);
    }
    const gate = level(1);
    // The wobble also moves the volume, so the end of the note needs its own fade.
    gate.gain.setValueAtTime(1, off);
    gate.gain.linearRampToValueAtTime(0, off + tone.release * 2);
    amp.connect(gate);
    return startVoice(track, time, off + tone.release * 2, [...waves, ...helpers], gate);
  }

  function playDrum(track: Track, drum: Drum, time: number, steps: number, loudness: number) {
    const mix = level(1);
    const sources: AudioScheduledSourceNode[] = [];
    let end = time;
    if (drum.body) {
      const { from, to, seconds, decay, gain } = drum.body;
      const body = oscillator("triangle", from, time);
      body.frequency.setValueAtTime(from, time);
      body.frequency.exponentialRampToValueAtTime(to, time + seconds);
      body.connect(strike(gain * loudness, time, decay / 2)).connect(mix);
      sources.push(body);
      end = Math.max(end, time + decay * 2);
    }
    if (drum.ring) {
      const { pitches, decay, gain } = drum.ring;
      const ring = strike(gain * loudness, time, decay);
      ring.connect(mix);
      sources.push(...pitches.map((hz) => oscillator("square", hz, time)));
      sources.forEach((source) => source.connect(ring));
      end = Math.max(end, time + decay * 4);
    }
    if (drum.noise) {
      const { type, hz, q, gain, bursts = [0] } = drum.noise;
      // A long hat is an open hat.
      const decay = drum.noise.decay * (steps > 1 ? 2.6 : 1);
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = hz;
      filter.Q.value = q;
      filter.connect(mix);
      for (const [i, wait] of bursts.entries()) {
        const source = context.createBufferSource();
        source.buffer = noise;
        // Another piece of the noise for each hit, but the same piece in every run.
        source.start(time + wait, (time * 7.13) % 1);
        const last = i === bursts.length - 1;
        source.connect(strike(gain * loudness, time + wait, last ? decay : 0.006)).connect(filter);
        sources.push(source);
        end = Math.max(end, time + wait + decay * 4);
      }
    }
    return startVoice(track, time, end, sources, mix);
  }

  return {
    output,
    buses,
    play(
      track: Track,
      instrument: string,
      note: { time: number; seconds: number; steps: number; pitch: number; loudness: number },
    ): Voice {
      const { time, seconds, steps, pitch, loudness } = note;
      const drum = DRUMS[instrument];
      return drum
        ? playDrum(track, drum, time, steps, loudness)
        : playTone(track, TONES[instrument], time, seconds, pitch, loudness);
    },
  };
}
