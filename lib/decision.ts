export const CONTEXT =
  "Marea is a party game where friends make music together with their voices. " +
  "This is one sound picked up by the microphone in the room. " +
  "The song has tracks such as drums, bass, guitar and keys. " +
  "People may speak English, Italian, Spanish, French or German.";

export const questions = {
  route: {
    type: "choice",
    instructions: "What is the person doing in this recording?",
    criteria: {
      beatbox: "Making drum sounds or a beat with the mouth",
      melody: "Humming, singing or whistling a tune",
      control:
        "Saying a simple control command for the music that is playing: undo, mute, bring back, louder, quieter, faster, slower, start over",
      creative:
        "Saying a free instruction about the music or its world: add or change an instrument, a style, a mood or a place",
      ignore:
        "Anything else: friends talking, comments, questions, requests that are not about the music, laughter, cough, steps, noise",
    },
  },
  action: {
    type: "choice",
    instructions: "Which control command does the person say?",
    criteria: {
      undo: "Undo or cancel the last change",
      mute: "Mute, silence or remove a track or the sound",
      unmute: "Bring a muted track back",
      louder: "Turn the volume up",
      quieter: "Turn the volume down",
      faster: "Make the music faster",
      slower: "Make the music slower",
      restart: "Delete everything and start again",
      none: "No control command",
    },
  },
  target: {
    type: "choice",
    instructions: "Which track does the person name?",
    criteria: {
      drums: "Drums",
      bass: "Bass",
      guitar: "Guitar",
      keys: "Piano or keyboard",
      all: "No single track, or the whole song",
    },
  },
} as const;

type Questions = typeof questions;

export type Decision = {
  [Name in keyof Questions]: {
    choice: keyof Questions[Name]["criteria"];
    probabilities: Record<keyof Questions[Name]["criteria"], number>;
  };
};
