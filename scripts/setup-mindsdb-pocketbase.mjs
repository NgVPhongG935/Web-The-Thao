/**
 * Kết nối dữ liệu PocketBase với MindsDB Studio.
 *
 * Lưu ý: bản MindsDB Anton (Windows) KHÔNG có engine `sqlite`.
 * Cách làm: export JSON từ PocketBase → đọc bằng engine `duckdb`.
 *
 * Chạy:
 *   node scripts/setup-mindsdb-pocketbase.mjs
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const MINDSDB_URL = (process.env.MINDSDB_URL || "http://127.0.0.1:47334").replace(/\/$/, "");
const DB_ALIAS = "sportkick";

function defaultPbDb() {
  return "D:/cursor/pocketbase_0.39.4_windows_amd64/pb_data/data.db";
}

function resolvePbDbFile() {
  const argIdx = process.argv.indexOf("--db");
  if (argIdx !== -1 && process.argv[argIdx + 1]) {
    return resolve(process.argv[argIdx + 1]);
  }
  try {
    const env = loadEnv();
    if (env.POCKETBASE_DATA_DB?.trim()) return resolve(env.POCKETBASE_DATA_DB.trim());
  } catch {
    // ignore
  }
  const fallback = defaultPbDb();
  return existsSync(fallback) ? fallback : null;
}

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

async function mindsSql(query) {
  const res = await fetch(`${MINDSDB_URL}/api/sql/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { ok: res.ok && data?.type !== "error", status: res.status, data };
}

async function main() {
  const ping = await fetch(`${MINDSDB_URL}/api/util/ping`);
  if (!ping.ok) {
    console.error("MindsDB chưa chạy — mở http://127.0.0.1:47334/editor trước.");
    process.exit(1);
  }

  const pbDb = resolvePbDbFile();
  console.log("=== MindsDB + PocketBase ===\n");
  if (pbDb) console.log("PocketBase SQLite:", pbDb.replace(/\\/g, "/"));

  const sqliteTest = await mindsSql(
    "CREATE DATABASE IF NOT EXISTS _sqlite_test WITH ENGINE = 'sqlite', PARAMETERS = {\"db_file\": \"test.db\"};",
  );
  if (sqliteTest.data?.error_message?.includes("no engine 'sqlite'")) {
    console.log("⚠ MindsDB của bạn không có engine sqlite (bình thường với Anton Windows).");
    console.log("  → Dùng export JSON + engine duckdb (bên dưới).\n");
  }

  console.log("1) Export dữ liệu từ PocketBase API...");
  const exp = spawnSync(process.execPath, ["scripts/export-pocketbase-for-mindsdb.mjs"], {
    stdio: "inherit",
    cwd: process.cwd(),
  });
  if (exp.status !== 0) process.exit(exp.status ?? 1);

  const outDir = resolve(".mindsdb-export").replace(/\\/g, "/");
  const duckPath = `${outDir}/sportkick.duckdb`;

  console.log("\n2) Tạo kết nối duckdb trong MindsDB...");
  const create = await mindsSql(
    `CREATE DATABASE IF NOT EXISTS ${DB_ALIAS} WITH ENGINE = 'duckdb', PARAMETERS = {"database": "${duckPath}"};`,
  );
  if (!create.ok) {
    console.error("Không tạo duckdb:", JSON.stringify(create.data).slice(0, 400));
    process.exit(1);
  }
  console.log("   ✓ database", DB_ALIAS);

  console.log("\n3) Mở Editor và chạy SQL (copy từng block):\n");
  console.log(`-- Cách 1: query trực tiếp (không cần tạo bảng)
SELECT id, body, sender_role FROM ${DB_ALIAS} (
  SELECT id, body, sender_role FROM read_json_auto('${outDir}/support_messages.json')
);

-- Cách 2: tạo VIEW (chạy 1 lần, query sau ngắn hơn)
CREATE VIEW mindsdb.support_messages FROM ${DB_ALIAS} (
  SELECT * FROM read_json_auto('${outDir}/support_messages.json')
);
SELECT id, body, sender_role FROM mindsdb.support_messages;

CREATE VIEW mindsdb.products FROM ${DB_ALIAS} (
  SELECT * FROM read_json_auto('${outDir}/products.json')
);
SELECT name, slug, price FROM mindsdb.products LIMIT 10;
`);

  console.log("Refresh dữ liệu: node scripts/export-pocketbase-for-mindsdb.mjs");
  console.log("Editor: http://127.0.0.1:47334/editor");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
