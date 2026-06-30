/**
 * Patch support collections cho AI v2 (escalate + sender ai).
 * Chạy: node scripts/setup-support-v2-pocketbase.mjs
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
  if (!res.ok) {
    throw new Error(`${init.method ?? "GET"} ${path} → ${res.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

async function getCollection(baseUrl, token, name) {
  try {
    return await pbFetch(baseUrl, token, `/api/collections/${name}`);
  } catch {
    return null;
  }
}

function hasField(col, fieldName) {
  return col?.fields?.some((f) => f.name === fieldName);
}

async function patchCollection(baseUrl, token, col, patch) {
  await pbFetch(baseUrl, token, `/api/collections/${col.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
}

async function ensureThreadFields(baseUrl, token, col) {
  const fields = [...(col.fields ?? [])];
  let changed = false;
  if (!hasField(col, "escalated_to_human")) {
    fields.push({ name: "escalated_to_human", type: "bool", required: false });
    changed = true;
    console.log("  + field support_threads.escalated_to_human");
  }
  if (!hasField(col, "escalated_at")) {
    fields.push({ name: "escalated_at", type: "date", required: false });
    changed = true;
    console.log("  + field support_threads.escalated_at");
  }
  if (changed) {
    await patchCollection(baseUrl, token, col, { fields });
  } else {
    console.log("  · support_threads fields đã đủ");
  }
}

async function ensureSentAtField(baseUrl, token, col) {
  const fields = [...(col.fields ?? [])];
  if (hasField(col, "sent_at")) {
    console.log("  · sent_at đã có");
    return;
  }
  fields.push({ name: "sent_at", type: "date", required: false });
  await patchCollection(baseUrl, token, col, { fields });
  console.log("  + field support_messages.sent_at");
}

async function backfillSentAt(baseUrl, token) {
  const res = await pbFetch(
    baseUrl,
    token,
    "/api/collections/support_messages/records?perPage=500&sort=id",
  );
  const items = res.items ?? [];
  let patched = 0;
  const baseMs = Date.now();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.sent_at) continue;
    const source = item.created || item.updated;
    const sent_at =
      source || new Date(baseMs - (items.length - 1 - i) * 60_000).toISOString();
    await pbFetch(baseUrl, token, `/api/collections/support_messages/records/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sent_at }),
    });
    patched += 1;
  }
  if (patched > 0) {
    console.log(`  + backfill sent_at cho ${patched} tin cũ`);
  } else {
    console.log("  · không cần backfill sent_at");
  }
}

async function ensureAiSenderRole(baseUrl, token, col) {
  const fields = [...(col.fields ?? [])];
  const idx = fields.findIndex((f) => f.name === "sender_role");
  if (idx === -1) {
    console.log("  ! không tìm thấy sender_role — chạy setup-support-pocketbase.mjs trước");
    return;
  }
  const current = fields[idx];
  const values = new Set([...(current.values ?? []), "customer", "admin", "ai"]);
  if (values.size === (current.values ?? []).length && current.values?.includes("ai")) {
    console.log("  · sender_role đã có ai");
    return;
  }
  fields[idx] = { ...current, values: ["customer", "admin", "ai"] };
  await patchCollection(baseUrl, token, col, { fields });
  console.log("  + sender_role thêm giá trị ai");
}

async function main() {
  const env = loadEnv();
  const baseUrl = (env.NEXT_PUBLIC_POCKETBASE_URL || "http://127.0.0.1:8080").replace(/\/$/, "");
  const email = env.POCKETBASE_ADMIN_EMAIL;
  const password = env.POCKETBASE_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Thiếu POCKETBASE_ADMIN_EMAIL / POCKETBASE_ADMIN_PASSWORD trong .env.local");
  }

  console.log(`Đăng nhập PocketBase ${baseUrl}...`);
  const auth = await pbFetch(baseUrl, null, "/api/collections/_superusers/auth-with-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identity: email, password }),
  });
  const token = auth.token;

  const threadsCol = await getCollection(baseUrl, token, "support_threads");
  const messagesCol = await getCollection(baseUrl, token, "support_messages");
  if (!threadsCol || !messagesCol) {
    throw new Error('Chưa có support collections — chạy: node scripts/setup-support-pocketbase.mjs');
  }

  console.log("\nPatch support_threads:");
  await ensureThreadFields(baseUrl, token, threadsCol);

  console.log("\nPatch support_messages:");
  await ensureSentAtField(baseUrl, token, messagesCol);
  await ensureAiSenderRole(baseUrl, token, messagesCol);
  await backfillSentAt(baseUrl, token);

  console.log("\nHoàn tất v2. Thêm OPENAI_API_KEY (Groq) vào .env.local để bật AI.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
