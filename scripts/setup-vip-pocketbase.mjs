/**
 * Thêm field VIP vào collections users + orders trên PocketBase.
 * Chạy: node scripts/setup-vip-pocketbase.mjs
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const VIP_TIER_VALUES = ["none", "member", "silver", "gold", "diamond"];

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

function selectField(name, required = false) {
  return {
    hidden: false,
    maxSelect: 1,
    name,
    presentable: false,
    required,
    system: false,
    type: "select",
    values: VIP_TIER_VALUES,
  };
}

function numberField(name, required = false) {
  return {
    hidden: false,
    min: 0,
    name,
    onlyInt: true,
    presentable: false,
    required,
    system: false,
    type: "number",
  };
}

function boolField(name) {
  return {
    hidden: false,
    name,
    presentable: false,
    required: false,
    system: false,
    type: "bool",
  };
}

const USER_VIP_FIELDS = [
  selectField("vip_tier"),
  numberField("lifetime_spend"),
  boolField("vip_locked"),
  selectField("vip_locked_tier"),
];

const ORDER_VIP_FIELDS = [
  numberField("subtotal"),
  selectField("vip_tier_applied"),
  numberField("vip_discount_percent"),
  numberField("vip_discount_amount"),
  boolField("vip_spend_counted"),
];

const ORDER_CORE_FIELDS = [
  {
    hidden: false,
    max: 0,
    min: 0,
    name: "order_code",
    pattern: "",
    presentable: true,
    primaryKey: false,
    required: false,
    system: false,
    type: "text",
  },
  boolField("stock_deducted"),
];

async function pbFetch(baseUrl, token, path, init = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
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

function mergeFields(existing, additions) {
  const names = new Set(existing.map((f) => f.name));
  const merged = [...existing];
  for (const field of additions) {
    if (names.has(field.name)) {
      console.log(`  · bỏ qua (đã có): ${field.name}`);
      continue;
    }
    merged.push(field);
    console.log(`  + thêm field: ${field.name}`);
  }
  return merged;
}

async function patchCollection(baseUrl, token, collectionName, additions) {
  const col = await pbFetch(baseUrl, token, `/api/collections/${collectionName}`);
  const fields = mergeFields(col.fields ?? [], additions);
  await pbFetch(baseUrl, token, `/api/collections/${collectionName}`, {
    method: "PATCH",
    body: JSON.stringify({ fields }),
  });
  console.log(`✓ Cập nhật collection "${collectionName}"`);
}

async function resetAdminVipFields(baseUrl, token) {
  const res = await pbFetch(
    baseUrl,
    token,
    `/api/collections/users/records?perPage=500&filter=${encodeURIComponent('role = "admin"')}`,
  );
  for (const user of res.items ?? []) {
    await pbFetch(baseUrl, token, `/api/collections/users/records/${user.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        vip_tier: "none",
        lifetime_spend: 0,
        vip_locked: false,
        vip_locked_tier: "",
      }),
    });
    console.log(`  · reset VIP admin: ${user.email ?? user.id}`);
  }
}

function isCompletedOrderStatus(status) {
  const key = String(status ?? "").toLowerCase();
  return key === "completed" || key === "delivered" || key.includes("đã giao thành công");
}

function resolveTierFromSpend(spend) {
  const tiers = [
    { tier: "member", min: 11_000_000 },
    { tier: "silver", min: 15_000_000 },
    { tier: "gold", min: 25_000_000 },
    { tier: "diamond", min: 40_000_000 },
  ];
  let resolved = "none";
  for (const t of tiers) {
    if (spend >= t.min) resolved = t.tier;
  }
  return resolved;
}

async function backfillCustomerVip(baseUrl, token) {
  const usersRes = await pbFetch(baseUrl, token, "/api/collections/users/records?perPage=500");
  const ordersRes = await pbFetch(baseUrl, token, "/api/collections/orders/records?perPage=500");
  const orders = ordersRes.items ?? [];

  for (const order of orders) {
    if (!isCompletedOrderStatus(order.status)) continue;
    if (order.vip_spend_counted === true) continue;
    await pbFetch(baseUrl, token, `/api/collections/orders/records/${order.id}`, {
      method: "PATCH",
      body: JSON.stringify({ vip_spend_counted: true }),
    });
  }

  let synced = 0;
  for (const user of usersRes.items ?? []) {
    if (user.role === "admin") continue;
    const userId = user.id;
    let spend = 0;
    for (const order of orders) {
      if (order.user_id !== userId) continue;
      if (!isCompletedOrderStatus(order.status)) continue;
      spend += Number(order.total_price ?? order.total ?? 0);
    }
    const tier = resolveTierFromSpend(Math.max(0, Math.trunc(spend)));
    await pbFetch(baseUrl, token, `/api/collections/users/records/${userId}`, {
      method: "PATCH",
      body: JSON.stringify({
        lifetime_spend: Math.max(0, Math.trunc(spend)),
        vip_tier: tier,
        vip_locked: false,
        vip_locked_tier: "",
      }),
    });
    synced += 1;
    console.log(`  · ${user.email ?? userId}: ${tier} · ${spend}đ`);
  }
  console.log(`✓ Đồng bộ ${synced} khách hàng`);
}

async function backfillOrderCodes(baseUrl, token) {
  const ordersRes = await pbFetch(baseUrl, token, "/api/collections/orders/records?perPage=500");
  let fixed = 0;
  for (const order of ordersRes.items ?? []) {
    const code = String(order.order_code ?? "").trim();
    if (code) continue;
    const generated = `SK-${String(order.id).slice(-8).toUpperCase()}`;
    await pbFetch(baseUrl, token, `/api/collections/orders/records/${order.id}`, {
      method: "PATCH",
      body: JSON.stringify({ order_code: generated }),
    });
    fixed += 1;
  }
  console.log(`✓ Gán mã đơn cho ${fixed} bản ghi thiếu order_code`);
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
    body: JSON.stringify({ identity: email, password }),
  });
  const token = auth.token;

  console.log("\nCollection users:");
  await patchCollection(baseUrl, token, "users", USER_VIP_FIELDS);

  console.log("\nCollection orders:");
  await patchCollection(baseUrl, token, "orders", [...ORDER_CORE_FIELDS, ...ORDER_VIP_FIELDS]);

  console.log("\nReset VIP cho tài khoản admin:");
  await resetAdminVipFields(baseUrl, token);

  console.log("\nĐồng bộ VIP từ đơn hoàn tất:");
  await backfillCustomerVip(baseUrl, token);

  console.log("\nBổ sung mã đơn (order_code):");
  await backfillOrderCodes(baseUrl, token);

  console.log("\nHoàn tất.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
