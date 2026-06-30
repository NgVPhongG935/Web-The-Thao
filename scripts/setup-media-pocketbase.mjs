/**
 * Tạo collections media + site_slots trên PocketBase và seed slot mặc định.
 * Chạy: node scripts/setup-media-pocketbase.mjs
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

const PUBLIC_RULES = {
  listRule: "",
  viewRule: "",
  createRule: '@request.auth.role = "admin"',
  updateRule: '@request.auth.role = "admin"',
  deleteRule: '@request.auth.role = "admin"',
};

const DEFAULT_SLOTS = [
  {
    slot_key: "hero-1",
    sort_order: 1,
    eyebrow: "Khuyến mãi",
    title: "Ưu đãi lên đến 50%",
    subtitle: "Giảm thêm 10% khi mua từ 2 sản phẩm giảm giá",
    cta_label: "Mua ngay",
    href: "/category/giam-gia",
    enabled: true,
  },
  {
    slot_key: "hero-2",
    sort_order: 2,
    eyebrow: "Bộ sưu tập mới",
    title: "Giày FG mùa giải mới",
    subtitle: "Nike Phantom · Mercurial · Predator",
    cta_label: "Khám phá",
    href: "/category/giay-da-banh",
    enabled: true,
  },
  {
    slot_key: "hero-3",
    sort_order: 3,
    eyebrow: "Đội tuyển & CLB",
    title: "Áo đấu chính hãng",
    subtitle: "Barcelona · Real Madrid · Việt Nam",
    cta_label: "Xem bộ sưu tập",
    href: "/category/ao-dau",
    enabled: true,
  },
  {
    slot_key: "banner-euro",
    sort_order: 10,
    eyebrow: "Bộ sưu tập đặc biệt",
    title: "Euro & World Cup",
    subtitle: "",
    cta_label: "Khám phá ngay",
    href: "/category/ao-dau",
    enabled: true,
  },
  {
    slot_key: "category-giay-da-banh",
    sort_order: 20,
    title: "Giày đá banh",
    href: "/category/giay-da-banh",
    enabled: true,
  },
  {
    slot_key: "category-ao-dau",
    sort_order: 21,
    title: "Áo đấu",
    href: "/category/ao-dau",
    enabled: true,
  },
  {
    slot_key: "category-bong",
    sort_order: 22,
    title: "Bóng",
    href: "/category/bong",
    enabled: true,
  },
  {
    slot_key: "category-phu-kien",
    sort_order: 23,
    title: "Phụ kiện",
    href: "/category/phu-kien",
    enabled: true,
  },
];

async function seedSlots(baseUrl, token) {
  const res = await pbFetch(
    baseUrl,
    token,
    `/api/collections/site_slots/records?perPage=1`,
  );
  if ((res.items ?? []).length > 0) {
    console.log("  · site_slots đã có dữ liệu — bỏ qua seed");
    return;
  }
  for (const slot of DEFAULT_SLOTS) {
    await pbFetch(baseUrl, token, "/api/collections/site_slots/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(slot),
    });
  }
  console.log(`  + seed ${DEFAULT_SLOTS.length} site_slots`);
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

  console.log("\nCollection media:");
  const mediaCol = await ensureCollection(baseUrl, token, {
    name: "media",
    type: "base",
    ...PUBLIC_RULES,
    fields: [
      {
        name: "name",
        type: "text",
        required: true,
        presentable: true,
      },
      {
        name: "file",
        type: "file",
        maxSelect: 1,
        maxSize: 5242880,
        mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
      },
      {
        name: "external_url",
        type: "url",
      },
      {
        name: "alt",
        type: "text",
      },
      {
        name: "tags",
        type: "json",
      },
    ],
  });

  console.log("\nCollection site_slots:");
  await ensureCollection(baseUrl, token, {
    name: "site_slots",
    type: "base",
    ...PUBLIC_RULES,
    fields: [
      {
        name: "slot_key",
        type: "text",
        required: true,
        presentable: true,
      },
      {
        name: "media_id",
        type: "relation",
        collectionId: mediaCol.id,
        maxSelect: 1,
        cascadeDelete: false,
      },
      {
        name: "fallback_url",
        type: "url",
      },
      {
        name: "title",
        type: "text",
      },
      {
        name: "subtitle",
        type: "text",
      },
      {
        name: "eyebrow",
        type: "text",
      },
      {
        name: "cta_label",
        type: "text",
      },
      {
        name: "href",
        type: "text",
      },
      {
        name: "enabled",
        type: "bool",
      },
      {
        name: "sort_order",
        type: "number",
      },
    ],
  });

  console.log("\nSeed site_slots:");
  await seedSlots(baseUrl, token);

  console.log("\nHoàn tất.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
