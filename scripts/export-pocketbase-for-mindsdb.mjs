/**
 * Export PocketBase collections → JSON cho MindsDB (engine duckdb/files).
 * Chạy: node scripts/export-pocketbase-for-mindsdb.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";

const COLLECTIONS = [
  "products",
  "orders",
  "support_threads",
  "support_messages",
  "users",
  "product_reviews",
  "inventory_history",
];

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

async function pbFetch(baseUrl, token, collection) {
  const items = [];
  let page = 1;
  const path = `/api/collections/${collection}/records`;
  while (true) {
    const res = await fetch(
      `${baseUrl}${path}?page=${page}&perPage=200&sort=id`,
      { headers: { Authorization: token } },
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`${collection} → ${res.status} ${text.slice(0, 200)}`);
    }
    const data = await res.json();
    items.push(...(data.items ?? []));
    if (page >= (data.totalPages ?? 1)) break;
    page += 1;
  }
  return items;
}

async function main() {
  const env = loadEnv();
  const baseUrl = (env.NEXT_PUBLIC_POCKETBASE_URL || "http://127.0.0.1:8080").replace(
    /\/$/,
    "",
  );
  const identity = env.POCKETBASE_ADMIN_EMAIL;
  const password = env.POCKETBASE_ADMIN_PASSWORD;
  if (!identity || !password) {
    throw new Error("Thiếu POCKETBASE_ADMIN_EMAIL / POCKETBASE_ADMIN_PASSWORD");
  }

  const authRes = await fetch(`${baseUrl}/api/collections/_superusers/auth-with-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identity, password }),
  });
  if (!authRes.ok) throw new Error("Không đăng nhập PocketBase admin");
  const { token } = await authRes.json();

  const outDir = resolve(process.cwd(), ".mindsdb-export");
  mkdirSync(outDir, { recursive: true });

  console.log("Export →", outDir);
  for (const name of COLLECTIONS) {
    try {
      const records = await pbFetch(baseUrl, token, name);
      const file = resolve(outDir, `${name}.json`);
      writeFileSync(file, JSON.stringify(records, null, 2), "utf8");
      console.log(`  ${name}: ${records.length} records`);
    } catch (err) {
      console.log(`  ${name}: bỏ qua (${err instanceof Error ? err.message : err})`);
    }
  }

  const duckPath = resolve(outDir, "sportkick.duckdb").replace(/\\/g, "/");
  const jsonGlob = resolve(outDir, "*.json").replace(/\\/g, "/");

  console.log("\n--- Dán vào MindsDB Editor (http://127.0.0.1:47334/editor) ---\n");
  console.log(`CREATE DATABASE IF NOT EXISTS sportkick
WITH ENGINE = 'duckdb',
PARAMETERS = {"database": "${duckPath}"};`);
  console.log(`
-- Query trực tiếp (MindsDB 26 — KHÔNG dùng CREATE TABLE sportkick.xxx):
SELECT id, body, sender_role FROM sportkick (
  SELECT id, body, sender_role FROM read_json_auto('${resolve(outDir, "support_messages.json").replace(/\\/g, "/")}')
);

-- Hoặc tạo VIEW trong project mindsdb (chạy 1 lần):
CREATE VIEW mindsdb.support_messages FROM sportkick (
  SELECT * FROM read_json_auto('${resolve(outDir, "support_messages.json").replace(/\\/g, "/")}')
);
SELECT id, body, sender_role FROM mindsdb.support_messages;
`);
  console.log("\nChạy lại script này khi cần refresh dữ liệu từ PocketBase.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
