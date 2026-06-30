export type AiGenerateResult =
  | { ok: true; text: string; provider: "openai" }
  | {
      ok: false;
      error: string;
      kind: "config" | "transient";
      provider: "openai";
    };
