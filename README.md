# Marea: a generative music party game

[![CI](https://github.com/marcopesani/marea/actions/workflows/ci.yml/badge.svg)](https://github.com/marcopesani/marea/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Marea is an open source music game for the browser. Players sing, hum or beatbox, and their voices become generative music with an audio-reactive 3D scene.

> **Status: early rebuild.** Marea is being rebuilt on [Next.js](https://nextjs.org). The [live site](https://marea-three-alpha.vercel.app) currently shows only a work-in-progress page. The game is not playable here yet.

## Run it locally

You need Node.js 20.9 or later and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/marcopesani/marea.git
cd marea
pnpm install
pnpm dev
```

Then open [http://localhost:3000](http://localhost:3000).

### Spikes

Spikes are small experiments that prepare the game. Each one has its own page under `/spikes`:

- [`/spikes/genui`](https://marea-three-alpha.vercel.app/spikes/genui): an AI model generates a small interface, built with the [AI SDK](https://ai-sdk.dev) and [json-render](https://json-render.dev).
- [`/spikes/listening`](https://marea-three-alpha.vercel.app/spikes/listening): beatbox into the microphone and hear the same beat, rebuilt from notes. It runs in the browser, with a [small model](lib/listening/training/README.md) trained on the Amateur Vocal Percussion dataset (CC BY 4.0).

To run `/spikes/genui` locally, create an [OpenRouter API key](https://openrouter.ai/settings/keys) and put it in `.env.local`:

```bash
OPENROUTER_API_KEY=your-key
```

## Contributing

Bug reports, ideas and pull requests are welcome. Read the [contributing guide](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first. To report a vulnerability, follow the [security policy](SECURITY.md).

## License

[MIT](LICENSE)
