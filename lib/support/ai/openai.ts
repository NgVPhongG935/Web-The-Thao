import OpenAI from "openai";
import { buildSystemPrompt } from "./prompt";
import type { AiGenerateResult } from "./types";

export async function generateOpenAiReply(
  contextBlock: string,
  userMessage: string,
): Promise<AiGenerateResult> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      error: "missing OPENAI_API_KEY",
      kind: "config",
      provider: "openai",
    };
  }

  const baseURL = (
    process.env.OPENAI_BASE_URL?.trim() || "https://api.groq.com/openai/v1"
  ).replace(/\/$/, "");
  const model =
    process.env.OPENAI_MODEL?.trim() || "llama-3.3-70b-versatile";

  try {
    const client = new OpenAI({ apiKey, baseURL });
    const res = await client.chat.completions.create({
      model,
      temperature: 0.4,
      messages: [
        { role: "system", content: buildSystemPrompt(contextBlock) },
        { role: "user", content: userMessage.trim() || "Xin chào" },
      ],
    });

    const text = res.choices[0]?.message?.content?.trim() ?? "";
    if (!text) {
      return { ok: false, error: "empty response", kind: "transient", provider: "openai" };
    }
    return { ok: true, text, provider: "openai" };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "openai error";
    const isQuota = /429|quota|rate.?limit/i.test(msg);
    if (isQuota) {
      return {
        ok: false,
        error: "ai_quota_exceeded",
        kind: "transient",
        provider: "openai",
      };
    }
    const isConfig = /401|403|invalid_api_key|authentication/i.test(msg);
    return {
      ok: false,
      error: msg,
      kind: isConfig ? "config" : "transient",
      provider: "openai",
    };
  }
}
