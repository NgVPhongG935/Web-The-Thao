/**
 * Kiểm tra nhanh AI chat: Groq (OpenAI-compatible) + PocketBase.
 * Chạy: node scripts/debug-support-ai.mjs
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv() {
  const path = resolve(process.cwd(), ".env.local");
  const raw = readFileSync(path, "utf8");
  const env = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return env;
}

async function pbFetch(baseUrl, token, path, init = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      ...(token ? { Authorization: token } : {}),
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

async function main() {
  const env = loadEnv();
  const baseUrl = (env.NEXT_PUBLIC_POCKETBASE_URL || "http://127.0.0.1:8080").replace(
    /\/$/,
    "",
  );
  const apiKey = env.OPENAI_API_KEY?.trim();
  const openaiBase = (env.OPENAI_BASE_URL?.trim() || "https://api.groq.com/openai/v1").replace(
    /\/$/,
    "",
  );
  const model = env.OPENAI_MODEL?.trim() || "llama-3.3-70b-versatile";

  console.log("--- GROQ (OpenAI SDK) ---");
  if (!apiKey) {
    console.log("· thiếu OPENAI_API_KEY");
  } else {
    console.log("key prefix:", apiKey.slice(0, 7) + "...");
    console.log("endpoint:", openaiBase);
    console.log("model:", model);
    const chatUrl = `${openaiBase}/chat/completions`;
    const res = await fetch(chatUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Trả lời 1 từ: ok" }],
        max_tokens: 10,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      const text = body?.choices?.[0]?.message?.content?.trim() ?? "(empty)";
      console.log("Groq OK:", text.slice(0, 60));
    } else {
      console.log("Groq FAIL:", res.status, JSON.stringify(body).slice(0, 200));
    }
  }

  console.log("\n--- PocketBase ---");
  const auth = await pbFetch(baseUrl, null, "/api/collections/_superusers/auth-with-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identity: env.POCKETBASE_ADMIN_EMAIL,
      password: env.POCKETBASE_ADMIN_PASSWORD,
    }),
  });
  if (!auth.ok) {
    console.log("FAIL: không đăng nhập PB", auth.status);
    return;
  }
  const token = auth.data.token;

  const msgsCol = await pbFetch(baseUrl, token, "/api/collections/support_messages");
  const senderField = msgsCol.data?.fields?.find((f) => f.name === "sender_role");
  console.log("sender_role values:", senderField?.values?.join(", ") ?? "?");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
