/**
 * Tạo collections order_status_history + inventory_history trên PocketBase.
 * Chạy: node scripts/setup-orders-pocketbase.mjs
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

const ADMIN_RULES = {
  listRule: '@request.auth.role = "admin"',
  viewRule: '@request.auth.role = "admin"',
  createRule: '@request.auth.role = "admin"',
  updateRule: '@request.auth.role = "admin"',
  deleteRule: '@request.auth.role = "admin"',
};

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

  console.log("\nCollection order_status_history:");
  await ensureCollection(baseUrl, token, {
    name: "order_status_history",
    type: "base",
    ...ADMIN_RULES,
    fields: [
      { name: "order_id", type: "text", required: true },
      { name: "order_code", type: "text" },
      { name: "from_status", type: "text" },
      { name: "to_status", type: "text", required: true },
      { name: "edited_by_user_id", type: "text" },
      { name: "edited_by_name", type: "text" },
      { name: "edited_by_email", type: "text" },
      { name: "edited_at", type: "date" },
    ],
  });

  console.log("\nCollection inventory_history:");
  await ensureCollection(baseUrl, token, {
    name: "inventory_history",
    type: "base",
    ...ADMIN_RULES,
    fields: [
      { name: "product_id", type: "text" },
      { name: "product_slug", type: "text" },
      { name: "product_name", type: "text" },
      { name: "order_id", type: "text" },
      { name: "order_code", type: "text" },
      { name: "size", type: "text" },
      { name: "quantity", type: "number", onlyInt: true },
      {
        name: "direction",
        type: "select",
        maxSelect: 1,
        values: ["in", "out"],
      },
      {
        name: "reason",
        type: "select",
        maxSelect: 1,
        values: [
          "order_deduct",
          "order_cancel_restore",
          "admin_manual_adjust",
          "stock_import",
          "stock_export",
        ],
      },
      { name: "stock_before", type: "number", onlyInt: true },
      { name: "stock_after", type: "number", onlyInt: true },
      { name: "actor_user_id", type: "text" },
      { name: "actor_name", type: "text" },
      { name: "actor_email", type: "text" },
      { name: "note", type: "text" },
    ],
  });

  console.log("\nHoàn tất.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
