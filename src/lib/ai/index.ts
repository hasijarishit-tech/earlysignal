import "server-only";
import { OpenAIProvider } from "./openai";
import type { LLMProvider } from "./provider";

/** Returns null when no LLM is configured, which switches the app to rule-based behaviour. */
export function getLLM(): LLMProvider | null {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  return new OpenAIProvider(key, process.env.OPENAI_MODEL || undefined, process.env.OPENAI_BASE_URL || undefined);
}
