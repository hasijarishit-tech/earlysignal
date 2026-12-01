import "server-only";
import type { LLMProvider } from "./provider";

export class OpenAIProvider implements LLMProvider {
  readonly name: string;
  constructor(
    private apiKey: string,
    private model = "gpt-4.1-mini",
    private baseUrl = "https://api.openai.com/v1",
  ) {
    this.name = `openai:${model}`;
  }

  private async complete(system: string, user: string, jsonMode: boolean): Promise<string> {
    let lastError: Error = new Error("LLM request failed");
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
          body: JSON.stringify({
            model: this.model,
            temperature: 0,
            ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
          }),
          signal: AbortSignal.timeout(60_000),
        });
        if (!res.ok) {
          // Do not surface response bodies: they can echo request details.
          const err = new Error(`LLM request failed with status ${res.status}`);
          if (res.status !== 429 && res.status < 500) throw Object.assign(err, { fatal: true });
          throw err;
        }
        const body = await res.json();
        const content = body?.choices?.[0]?.message?.content;
        if (typeof content !== "string") throw new Error("LLM returned an empty response");
        return content;
      } catch (e) {
        lastError = e as Error;
        if ((e as { fatal?: boolean }).fatal) break;
        await new Promise((r) => setTimeout(r, 800));
      }
    }
    throw lastError;
  }

  async json({ system, user }: { system: string; user: string }) {
    return JSON.parse(await this.complete(system, user, true));
  }

  text({ system, user }: { system: string; user: string }) {
    return this.complete(system, user, false);
  }
}
