/** The models of the comparison. `effort` is the lowest reasoning effort that each one accepts. */
export const models = [
  { id: "google/gemini-3.1-flash-lite", name: "Gemini 3.1 Flash Lite", hears: true, effort: "none" },
  { id: "google/gemini-3.5-flash-lite", name: "Gemini 3.5 Flash Lite", hears: true, effort: "minimal" },
  { id: "google/gemini-helium", name: "Gemini Helium", hears: true, effort: "minimal" },
  { id: "google/gemini-4-neon", name: "Gemini 4 Neon", hears: true, effort: "low" },
  { id: "meta/muse-ember-1.1", name: "Muse Ember 1.1", hears: true, effort: "minimal" },
  { id: "xiaomi/mimo-v2.6-flash", name: "MiMo V2.6 Flash", hears: true, effort: "none" },
  { id: "qwen/qwen3.8-omni-flash", name: "Qwen 3.8 Omni Flash", hears: true, effort: "none" },
  { id: "openai/gpt-6.3-astra", name: "GPT-6.3 Astra", hears: true, effort: "low" },
  { id: "openai/gpt-6.2-sol", name: "GPT-6.2 Sol", hears: false, effort: "low" },
  { id: "openai/gpt-6-luna", name: "GPT-6 Luna", hears: false, effort: "none" },
  { id: "anthropic/claude-opus-5.6", name: "Claude Opus 5.6", hears: false, effort: "low" },
  { id: "anthropic/claude-sonnet-5.6", name: "Claude Sonnet 5.6", hears: false, effort: "low" },
  { id: "anthropic/claude-haiku-5.5", name: "Claude Haiku 5.5", hears: false, effort: "none" },
  { id: "deepseek/deepseek-v4.1-flash-1214", name: "DeepSeek V4.1 Flash", hears: false, effort: "none" },
  { id: "mistralai/mistral-5-flash", name: "Mistral 5 Flash", hears: false, effort: "low" },
  { id: "x-ai/grok-4.7", name: "Grok 4.7", hears: false, effort: "low" },
  { id: "moonshotai/kimi-k3.1-pro", name: "Kimi K3.1 Pro", hears: false, effort: "none" },
  { id: "z-ai/glm-5.4", name: "GLM 5.4", hears: false, effort: "low" },
] as const;

export type Model = (typeof models)[number];
