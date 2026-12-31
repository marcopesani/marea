/** Quieter sounds are never a voice. */
const MIN_LEVEL = 0.012;
/** A voice is this much louder than the room, with the rest of the music that the microphone still hears. */
const ABOVE_ROOM = 3;
const START_MS = 50;
/** People pause between words. After this time the sentence is over. */
const END_MS = 700;
/** A sound without a pause for so long is the room and not a sentence. */
const MAX_MS = 12000;
const ROOM_SPEED = 0.05;

/** Follows the level of the microphone and says when a person starts and stops to speak. */
export function createSpeechDetector() {
  let room = MIN_LEVEL / ABOVE_ROOM;
  let speaking = false;
  let startMs: number | undefined;
  let lastLoudMs = 0;

  /** Give it the level (0 to 1) many times per second. `startMs` is the first loud moment. */
  return (level: number, nowMs: number): { speaking: boolean; startMs?: number } => {
    const isLoud = level > Math.max(MIN_LEVEL, room * ABOVE_ROOM);
    if (isLoud) {
      startMs ??= nowMs;
      lastLoudMs = nowMs;
    }
    if (speaking) {
      const tooLong = nowMs - startMs! > MAX_MS;
      if (tooLong) room = level;
      if (tooLong || nowMs - lastLoudMs > END_MS) {
        speaking = false;
        startMs = undefined;
      }
    } else if (isLoud) {
      speaking = nowMs - startMs! >= START_MS;
    } else {
      startMs = undefined;
      room += (level - room) * ROOM_SPEED;
    }
    return { speaking, startMs };
  };
}
