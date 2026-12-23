/** A chord as pitch classes (0 is C). `tones` goes from the root up: root, third, fifth, seventh, colours. */
export type Chord = { symbol: string; root: number; bass: number; tones: number[] };

const letters: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const names = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

export const mod12 = (pitch: number) => ((Math.round(pitch) % 12) + 12) % 12;
export const nameOf = (pitch: number) => `${names[mod12(pitch)]}${Math.floor(Math.round(pitch) / 12) - 1}`;
const classOf = (name: string) =>
  mod12(letters[name[0]] + [...name.slice(1)].reduce((sum, sign) => sum + (/[#♯]/.test(sign) ? 1 : -1), 0));

/** "Bb3" is 58. Null if it is not the name of a note. */
export function pitchOf(name: string): number | null {
  const [, note, octave] = name.match(/^([A-G][#b♯♭]*)(-?\d)$/) ?? [];
  if (!note) return null;
  const signs = classOf(note) - letters[note[0]];
  // Cb and B# belong to the octave of their letter.
  const shift = signs > 6 ? signs - 12 : signs < -6 ? signs + 12 : signs;
  return (Number(octave) + 1) * 12 + letters[note[0]] + shift;
}

/** Semitones above the root for each degree, before a sign like b or #. */
const degrees: Record<number, number> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 8: 12, 9: 14, 10: 16, 11: 17, 12: 19, 13: 21 };
const signed = (sign: string, degree: number) => degrees[degree] + (sign === "b" ? -1 : sign === "#" ? 1 : 0);

/** Reads symbols like Am9, F#m7b5, Dbmaj7#11, G13sus4, C6/9, E7#9 or Dm/F. Null if it is not a chord. */
export function chordOf(symbol: string): Chord | null {
  const [, rootName, rest = "", bassName] =
    symbol.replaceAll("♭", "b").replaceAll("♯", "#").match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/) ?? [];
  if (!rootName) return null;
  let left = rest.replace(/[(), ]/g, "").replace("6/9", "69").replace(/7?alt$/, "7#9b13");
  const take = (pattern: RegExp) => {
    const found = left.match(pattern);
    if (found) left = left.replace(pattern, "");
    return found;
  };
  let third: number | null = 4;
  let fifth = 7;
  let seventh: number | null = null;
  const colours: number[] = [];

  const major = take(/maj|Maj|M(?!i)|Δ|ma(?=\d)/);
  if (take(/^(?:dim|°|o(?=7|$))/)) [third, fifth, seventh] = [3, 6, /^7/.test(left) ? 9 : null];
  else if (take(/^ø7?/)) [third, fifth, seventh] = [3, 6, 10];
  else if (take(/^(?:min|mi|m|-)/)) third = 3;
  else if (take(/^(?:aug|\+)/)) fifth = 8;

  for (let sus = take(/sus([24])?/); sus; sus = null) {
    third = null;
    colours.push(sus[1] === "2" ? 2 : 5);
  }
  for (let add = take(/add([b#]?)(\d+)/); add; add = take(/add([b#]?)(\d+)/)) colours.push(signed(add[1], Number(add[2])));
  for (let change = take(/([b#])(5|9|11|13)/); change; change = take(/([b#])(5|9|11|13)/)) {
    if (change[2] === "5") fifth = signed(change[1], 5);
    else {
      seventh ??= major ? 11 : 10;
      colours.push(signed(change[1], Number(change[2])));
    }
  }
  const [number] = take(/69|13|11|9|7|6|5/) ?? [];
  if (left) return null;
  if (number === "5") third = null;
  if (number === "6" || number === "69") colours.push(9);
  if (number === "69") colours.push(14);
  if (["7", "9", "11", "13"].includes(number ?? "")) seventh ??= major ? 11 : 10;
  const has = (degree: number) => colours.some((colour) => Math.abs(colour - degrees[degree]) <= 1);
  if (["9", "11", "13"].includes(number ?? "") && !has(9)) colours.push(14);
  if (number === "11") colours.push(17);
  if (number === "13") colours.push(21);

  const root = classOf(rootName);
  const intervals = [0, third, fifth, seventh, ...colours].filter((one) => one !== null);
  const tones = [...new Set(intervals.map((interval) => mod12(root + interval)))];
  return { symbol, root, bass: bassName ? classOf(bassName) : root, tones };
}

/** The pitch of a degree of a chord: "3" is its own third, minor or major. "b7" and "#11" are exact. */
export function degreeOf(chord: Chord, sign: string, degree: number): number {
  const exact = signed(sign, degree);
  if (sign) return exact;
  const own = chord.tones.map((tone) => mod12(tone - chord.root));
  const near = [exact, exact - 1, exact + 1].find((interval) => own.includes(mod12(interval)));
  return near ?? exact;
}

/** Bars are separated by "|". The chords of one bar share it in equal parts. "%" repeats the last chord. */
export type Harmony = { chords: { chord: Chord; start: number; length: number }[]; length: number; unknown: string[] };

export function harmonyOf(text: string, beatsPerBar: number): Harmony {
  const bars = text.split("|").map((bar) => bar.trim()).filter(Boolean);
  const unknown: string[] = [];
  const chords: Harmony["chords"] = [];
  bars.forEach((bar, index) => {
    const symbols = bar.split(/\s+/);
    symbols.forEach((symbol, place) => {
      const chord = symbol === "%" ? chords.at(-1)?.chord : chordOf(symbol);
      if (!chord) return unknown.push(symbol);
      const length = beatsPerBar / symbols.length;
      chords.push({ chord, start: index * beatsPerBar + place * length, length });
    });
  });
  return { chords, length: bars.length * beatsPerBar, unknown };
}

export function chordAt({ chords, length }: Harmony, beat: number) {
  const inside = ((beat % length) + length) % length;
  return chords.findLast(({ start }) => start <= inside + 0.001) ?? chords[0];
}

/** Below this pitch, notes closer than a fifth sound like mud. */
const MUD = 48;

function choices(chord: Chord, voices: number, around: number, hasBass: boolean): number[][] {
  // The bass plays the root, so a rich chord leaves it out first, then the fifth.
  const [root, ...others] = chord.tones;
  const isFifth = (tone: number) => mod12(tone - chord.root) === 7;
  const ranked = [...others.filter((tone) => !isFifth(tone)), ...(hasBass && others.length >= 3 ? [] : [root])];
  const spare = [...others.filter(isFifth), ...(ranked.includes(root) ? [] : [root])];
  const wanted = [...ranked, ...spare].slice(0, Math.max(voices, 1));
  // Third and seventh are never dropped: they say what the chord is.
  const lists = wanted.map((tone) => {
    const near = around + ((mod12(tone - around) + 6) % 12) - 6;
    return [near - 12, near, near + 12].filter((pitch) => Math.abs(pitch - around) <= 11);
  });
  let all: number[][] = [[]];
  for (const list of lists) all = all.flatMap((some) => list.map((pitch) => [...some, pitch]));
  return all.map((pitches) => pitches.sort((a, b) => a - b));
}

function roughness(voicing: number[], around: number) {
  let cost = Math.abs(voicing.reduce((sum, pitch) => sum + pitch, 0) / voicing.length - around) * 0.6;
  for (let i = 1; i < voicing.length; i++) {
    const gap = voicing[i] - voicing[i - 1];
    if (gap === 1) cost += 9;
    if (gap > 9) cost += (gap - 9) * 1.5;
    if (voicing[i - 1] < MUD && gap < 7) cost += 6;
    if (voicing.some((pitch) => voicing[i] - pitch === 13)) cost += 7;
  }
  return cost;
}

/** Voice leading: each chord moves as little as it can, and the top voice moves by step. */
export function voicings(harmony: Harmony, voices: number, around: number, hasBass: boolean): number[][] {
  const options = harmony.chords.map(({ chord }) => choices(chord, voices, around, hasBass));
  const moving = (from: number[], to: number[]) => {
    const steps = to.map((pitch) => Math.min(...from.map((old) => Math.abs(old - pitch))));
    const top = Math.abs(to.at(-1)! - from.at(-1)!);
    return steps.reduce((sum, step) => sum + step, 0) + (top > 4 ? top : top * 0.5);
  };
  // The cheapest path through all the chords.
  let paths = options[0].map((voicing) => ({ cost: roughness(voicing, around), path: [voicing] }));
  for (const next of options.slice(1)) {
    paths = next.map((voicing) => {
      const costs = paths.map(({ cost, path }) => cost + moving(path.at(-1)!, voicing));
      const best = costs.indexOf(Math.min(...costs));
      return { cost: costs[best] + roughness(voicing, around), path: [...paths[best].path, voicing] };
    });
  }
  return paths.reduce((best, one) => (one.cost < best.cost ? one : best)).path;
}
