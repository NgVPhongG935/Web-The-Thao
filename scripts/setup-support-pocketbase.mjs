/**
 * Tạo collections support_threads + support_messages trên PocketBase.
 * Chạy: node scripts/setup-support-pocketbase.mjs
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

async function ensureCollection(baseUrl, token, body) {
  const existing = await getCollection(baseUrl, token, body.name);
  if (existing) {
    console.log(`  · collection "${body.name}" đã có`);
    return existing;
  }
  const created = await pbFetch(baseUrl, token, "/api/collections", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  console.log(`  + tạo collection "${body.name}"`);
  return created;
}

const THREAD_LIST_VIEW =
  '@request.auth.id != "" && (user_id = @request.auth.id || @request.auth.role = "admin")';
const THREAD_CREATE =
  '@request.auth.id != "" && (@request.body.user_id = @request.auth.id || @request.auth.role = "admin")';
const THREAD_UPDATE =
  'user_id = @request.auth.id || @request.auth.role = "admin"';
const THREAD_DELETE = '@request.auth.role = "admin"';

const MSG_LIST_VIEW =
  '@request.auth.id != "" && (thread_id.user_id = @request.auth.id || @request.auth.role = "admin")';
const MSG_CREATE =
  '(@request.auth.id != "" && @request.body.sender_role = "customer" && thread_id.user_id = @request.auth.id && @request.body.sender_user_id = @request.auth.id) || (@request.auth.role = "admin" && @request.body.sender_role = "admin" && @request.body.sender_user_id = @request.auth.id)';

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

  console.log("\nCollection support_threads:");
  const threadsCol = await ensureCollection(baseUrl, token, {
    name: "support_threads",
    type: "base",
    listRule: THREAD_LIST_VIEW,
    viewRule: THREAD_LIST_VIEW,
    createRule: THREAD_CREATE,
    updateRule: THREAD_UPDATE,
    deleteRule: THREAD_DELETE,
    fields: [
      { name: "user_id", type: "text", required: true, unique: true },
      { name: "customer_name", type: "text", required: false },
      { name: "customer_email", type: "text", required: false },
      { name: "last_message_at", type: "date", required: false },
      { name: "last_message_preview", type: "text", required: false, max: 120 },
      { name: "unread_by_admin", type: "number", required: false, min: 0 },
      { name: "unread_by_customer", type: "number", required: false, min: 0 },
    ],
  });

  console.log("\nCollection support_messages:");
  await ensureCollection(baseUrl, token, {
    name: "support_messages",
    type: "base",
    listRule: MSG_LIST_VIEW,
    viewRule: MSG_LIST_VIEW,
    createRule: MSG_CREATE,
    updateRule: null,
    deleteRule: null,
    fields: [
      {
        name: "thread_id",
        type: "relation",
        required: true,
        collectionId: threadsCol.id,
        maxSelect: 1,
        cascadeDelete: true,
      },
      {
        name: "sender_role",
        type: "select",
        required: true,
        maxSelect: 1,
        values: ["customer", "admin"],
      },
      { name: "sender_user_id", type: "text", required: true },
      { name: "body", type: "text", required: false, max: 2000 },
      {
        name: "image",
        type: "file",
        required: false,
        maxSelect: 1,
        maxSize: 3145728,
        mimeTypes: ["image/jpeg", "image/png", "image/webp"],
      },
      { name: "read_at", type: "date", required: false },
    ],
  });

  console.log("\nHoàn tất.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
