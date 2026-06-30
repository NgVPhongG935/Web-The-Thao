import { generateOpenAiReply } from "./openai";
import type { AiGenerateResult } from "./types";

export type { AiGenerateResult } from "./types";

export async function generateSupportReply(
  contextBlock: string,
  userMessage: string,
): Promise<AiGenerateResult> {
  return generateOpenAiReply(contextBlock, userMessage);
}
