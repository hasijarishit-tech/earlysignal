/** Minimal LLM abstraction: implement this to swap model vendors. */
export interface LLMProvider {
  readonly name: string;
  /** Returns parsed JSON. Callers must validate the shape. */
  json(args: { system: string; user: string }): Promise<unknown>;
  text(args: { system: string; user: string }): Promise<string>;
}
