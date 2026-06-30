/**
 * Collection customer_promos + patch orders (promo, payment).
 * Chạy: node scripts/setup-promo-pocketbase.mjs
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

const PROMO_OWNER =
  '@request.auth.id != "" && (user_id = @request.auth.id || email = @request.auth.email)';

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

  console.log("\nCollection customer_promos:");
  let promosCol = await getCollection(baseUrl, token, "customer_promos");
  if (!promosCol) {
    promosCol = await pbFetch(baseUrl, token, "/api/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "customer_promos",
        type: "base",
        listRule: PROMO_OWNER,
        viewRule: PROMO_OWNER,
        createRule: '@request.auth.role = "admin"',
        updateRule: '@request.auth.role = "admin"',
        deleteRule: '@request.auth.role = "admin"',
        fields: [
          { name: "email", type: "email", required: true },
          { name: "user_id", type: "text", required: false },
          { name: "code", type: "text", required: true, unique: true, max: 40 },
          { name: "percent", type: "number", required: true, min: 1, max: 90, onlyInt: true },
          { name: "title", type: "text", required: false, max: 120 },
          { name: "body", type: "text", required: false, max: 500 },
          { name: "used", type: "bool", required: false },
          { name: "sent_at", type: "date", required: false },
          { name: "used_at", type: "date", required: false },
        ],
      }),
    });
    console.log("  + tạo customer_promos");
  } else {
    console.log("  · customer_promos đã có");
  }

  console.log("\nPatch orders (promo + payment):");
  const ordersCol = await getCollection(baseUrl, token, "orders");
  if (!ordersCol) {
    console.log("  ! chưa có orders — bỏ qua");
  } else {
    const fields = [...(ordersCol.fields ?? [])];
    let changed = false;
    const add = [
      { name: "promo_code", type: "text", required: false, max: 40 },
      { name: "promo_discount_percent", type: "number", required: false, min: 0, max: 90 },
      { name: "promo_discount_amount", type: "number", required: false, min: 0 },
      {
        name: "payment_method",
        type: "select",
        required: false,
        maxSelect: 1,
        values: ["vietqr", "cod", "momo", "card"],
      },
    ];
    for (const f of add) {
      if (!hasField(ordersCol, f.name)) {
        fields.push(f);
        changed = true;
        console.log(`  + orders.${f.name}`);
      }
    }
    if (changed) {
      await patchCollection(baseUrl, token, ordersCol, { fields });
    } else {
      console.log("  · orders fields đã đủ");
    }
  }

  console.log("\nHoàn tất.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
