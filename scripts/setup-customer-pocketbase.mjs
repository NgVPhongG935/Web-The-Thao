/**
 * Tạo collections wishlists + product_reviews trên PocketBase.
 * Chạy: node scripts/setup-customer-pocketbase.mjs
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

const AUTH_OWNER = '@request.auth.id != "" && user_id = @request.auth.id';
const AUTH_CREATE_OWNER =
  '@request.auth.id != "" && @request.body.user_id = @request.auth.id';
const ADMIN_DELETE_REVIEWS =
  '@request.auth.id = user_id || @request.auth.role = "admin"';

async function patchReviewDeleteRule(baseUrl, token) {
  const col = await getCollection(baseUrl, token, "product_reviews");
  if (!col) return;
  if (col.deleteRule === ADMIN_DELETE_REVIEWS) {
    console.log("  · product_reviews deleteRule đã đúng");
    return;
  }
  await pbFetch(baseUrl, token, `/api/collections/${col.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deleteRule: ADMIN_DELETE_REVIEWS }),
  });
  console.log("  + cập nhật product_reviews deleteRule (admin có thể xóa)");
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

  console.log("\nCollection wishlists:");
  await ensureCollection(baseUrl, token, {
    name: "wishlists",
    type: "base",
    listRule: AUTH_OWNER,
    viewRule: AUTH_OWNER,
    createRule: AUTH_CREATE_OWNER,
    updateRule: AUTH_OWNER,
    deleteRule: AUTH_OWNER,
    fields: [
      { name: "user_id", type: "text", required: true },
      { name: "product_slug", type: "text", required: true, presentable: true },
    ],
  });

  console.log("\nCollection product_reviews:");
  await ensureCollection(baseUrl, token, {
    name: "product_reviews",
    type: "base",
    listRule: "",
    viewRule: "",
    createRule: AUTH_CREATE_OWNER,
    updateRule: AUTH_OWNER,
    deleteRule: ADMIN_DELETE_REVIEWS,
    fields: [
      { name: "user_id", type: "text", required: true },
      { name: "product_slug", type: "text", required: true, presentable: true },
      { name: "rating", type: "number", required: true, min: 1, max: 5, onlyInt: true },
      { name: "comment", type: "text", required: false, max: 1000 },
      { name: "author_name", type: "text", required: false },
      { name: "order_id", type: "text", required: false },
    ],
  });

  console.log("\nPatch product_reviews rules:");
  await patchReviewDeleteRule(baseUrl, token);

  console.log("\nHoàn tất.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
