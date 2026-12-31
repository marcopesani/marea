const ROOTS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const QUALITIES: Record<string, number[]> = {
  "": [0, 4, 7],
  m: [0, 3, 7],
  "7": [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  "9": [0, 4, 7, 10, 14],
  m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  "6": [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  dim: [0, 3, 6],
  sus: [0, 5, 7],
};

/** Moves a pitch by octaves into the 12 semitones that start at `lowest`. */
const fold = (pitch: number, lowest: number) => lowest + ((((pitch - lowest) % 12) + 12) % 12);

function read(symbol: string) {
  const [, letter, accidental, quality] = symbol.match(/^([A-G])([#b]?)(.*)$/)!;
  const shift = { "#": 1, b: -1, "": 0 }[accidental]!;
  return { root: ROOTS[letter] + shift, intervals: QUALITIES[quality] };
}

/** The notes of the chord near middle C, so the hands move little from chord to chord. */
export function chordPitches(symbol: string) {
  const { root, intervals } = read(symbol);
  return intervals.map((interval) => fold(root + interval, 57)).sort((a, b) => a - b);
}

/** The low note for the bass. */
export const chordRoot = (symbol: string) => fold(read(symbol).root, 31);

const SPOKEN =
  /(?<![\w'’])([A-Ga-g])(?:\s?(#|♯|sharp\b|b(?![a-z])|♭|flat\b))?\s?(major|maj|minor|min|m(?![a-z])|diminished|dim|suspended|sus)?\s?-?(7|9|6|seventh|seven|ninth|nine|sixth)?(?![\w#])/g;
const NUMBERS: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const DEGREES: Record<string, string> = { seventh: "7", seven: "7", ninth: "9", nine: "9", sixth: "6" };
const MAX_BARS = 16;

function symbolOf([, letter, accidental, kind = "", degree = ""]: RegExpMatchArray) {
  const sign = accidental ? (/[#♯s]/.test(accidental) ? "#" : "b") : "";
  const number = DEGREES[degree] ?? degree;
  const major = kind.startsWith("maj");
  const quality = kind.startsWith("m") && !major ? "m" : major && /[79]/.test(number) ? "maj" : "";
  const special = kind.startsWith("dim") ? "dim" : kind.startsWith("sus") ? "sus" : undefined;
  return letter.toUpperCase() + sign + (special ?? quality + number);
}

/** Finds "Dm7 for two bars, then F major seven, then G" and gives one chord for each bar. */
export function findChords(text: string): { chords: string[]; rest: string } {
  const found = [...text.matchAll(SPOKEN)];
  const isNamed = ([, , accidental, kind, degree]: RegExpMatchArray) => Boolean(accidental || kind || degree);
  const hasNamed = found.some(isNamed);
  // A letter alone can be a word: "a tambourine". It is a chord only next to other signs of chords.
  const matches = found.filter((match) => {
    if (isNamed(match)) return true;
    const after = text.slice(match.index + match[0].length);
    if (/^a$/i.test(match[1])) return match[1] === "A" && /^\s*($|[,.;|]|(for|then|and|to)\b)/.test(after);
    return hasNamed || (match[1] < "a" && /\b(chords?|progression|play|use)\b/i.test(text));
  });
  const chords = matches.flatMap((match, i) => {
    const after = text.slice(match.index + match[0].length, matches[i + 1]?.index);
    const [, count] = after.match(/^\W*(?:for\s+)?(\w+)\s+(?:bars?|measures?|times)\b/i) ?? [];
    const bars = NUMBERS[count?.toLowerCase()] ?? (Number(count) || 1);
    return Array<string>(Math.min(bars, MAX_BARS)).fill(symbolOf(match));
  });
  const words = matches.reduceRight((left, { index, 0: match }) => left.slice(0, index) + left.slice(index + match.length), text);
  return { chords: chords.slice(0, MAX_BARS), rest: words };
}
