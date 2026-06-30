/**
 * Tạo / patch collection subscribers cho newsletter.
 * Chạy: node scripts/setup-newsletter-pocketbase.mjs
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

async function ensureSubscriberFields(baseUrl, token, col) {
  const fields = [...(col.fields ?? [])];
  let changed = false;
  const toAdd = [
    { name: "subscribed_at", type: "date", required: false },
    { name: "last_discount_code", type: "text", required: false, max: 40 },
    {
      name: "last_discount_percent",
      type: "number",
      required: false,
      min: 0,
      max: 100,
      onlyInt: true,
    },
    { name: "last_discount_sent_at", type: "date", required: false },
  ];
  for (const field of toAdd) {
    if (!hasField(col, field.name)) {
      fields.push(field);
      changed = true;
      console.log(`  + field subscribers.${field.name}`);
    }
  }
  if (changed) {
    await patchCollection(baseUrl, token, col, {
      fields,
      updateRule: '@request.auth.role = "admin"',
    });
  } else {
    if (col.updateRule !== '@request.auth.role = "admin"') {
      await patchCollection(baseUrl, token, col, {
        updateRule: '@request.auth.role = "admin"',
      });
      console.log("  + patch subscribers.updateRule cho admin");
    } else {
      console.log("  · subscribers fields đã đủ");
    }
  }
}

async function backfillSubscribedAt(baseUrl, token) {
  const res = await pbFetch(
    baseUrl,
    token,
    "/api/collections/subscribers/records?perPage=500&sort=id",
  );
  const items = res.items ?? [];
  let patched = 0;
  const baseMs = Date.now();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.subscribed_at) continue;
    const source = item.created || item.updated;
    const subscribed_at =
      source || new Date(baseMs - (items.length - 1 - i) * 60_000).toISOString();
    await pbFetch(baseUrl, token, `/api/collections/subscribers/records/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscribed_at }),
    });
    patched += 1;
  }
  if (patched > 0) {
    console.log(`  + backfill subscribed_at cho ${patched} email`);
  } else {
    console.log("  · không cần backfill subscribed_at");
  }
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

  console.log("\nCollection subscribers:");
  let col = await ensureCollection(baseUrl, token, {
    name: "subscribers",
    type: "base",
    listRule: '@request.auth.role = "admin"',
    viewRule: '@request.auth.role = "admin"',
    createRule: null,
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
    fields: [
      {
        name: "email",
        type: "email",
        required: true,
        unique: true,
        presentable: true,
      },
      { name: "subscribed_at", type: "date", required: false },
      { name: "last_discount_code", type: "text", required: false, max: 40 },
      {
        name: "last_discount_percent",
        type: "number",
        required: false,
        min: 0,
        max: 100,
        onlyInt: true,
      },
      { name: "last_discount_sent_at", type: "date", required: false },
    ],
  });

  col = (await getCollection(baseUrl, token, "subscribers")) ?? col;
  console.log("\nPatch subscribers:");
  await ensureSubscriberFields(baseUrl, token, col);
  await backfillSubscribedAt(baseUrl, token);

  console.log("\nHoàn tất.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
