import { claudeAssistant, MODEL, type Assistant } from "./assistant.ts";
import { geminiAssistant } from "./gemini.ts";

/** Claude if there is a Claude key, otherwise Gemini, otherwise nothing. */
export function pickAssistant(env = process.env): { model: string; assistant: Assistant } | null {
  if (env.ANTHROPIC_API_KEY) return { model: MODEL, assistant: claudeAssistant() };
  if (env.GEMINI_API_KEY) {
    const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    return { model, assistant: geminiAssistant(model) };
  }
  return null;
}
