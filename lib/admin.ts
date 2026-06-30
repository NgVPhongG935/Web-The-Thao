import pb from "@/lib/pocketbase";
import { products as mockProducts, getProductBySlug } from "@/lib/data/products";
import { formatPrice } from "@/lib/format";
import {
  buildStockBySizeForSizes,
  isLegacyPoolStock,
  parseStockBySizeFromRecord,
  totalStockAmount,
} from "@/lib/inventory";
import { applyManualStockDelta } from "@/lib/stock-math";
import type {
  AdminOrderDetail,
  CartItem,
  InventoryHistoryReason,
  InventoryHistoryItem,
  Order,
  OrderStatus,
  OrderStatusHistoryItem,
  StockBySize,
} from "@/lib/types";
import {
  mapPbOrderStatus,
  orderStatusToPb,
  type OrderFlowStatus,
} from "@/lib/orders";
import { requestApplyOrderStock } from "@/lib/apply-order-stock";
import { handleVipSpendOnOrderStatusChange } from "@/lib/vip/recalculate";
import { fallbackOrderCode } from "@/lib/orders-merge";
import type { RecordModel } from "pocketbase";

export interface PbProduct {
  id: string;
  name: string;
  slug: string;
  brand: string;
  price: number;
  sale_price?: number;
  stockBySize: StockBySize;
  /** Danh sách size — lưu field sizes (JSON) trên PB */
  sizes: string[];
  /** Tổng tồn — đồng bộ field stock trên PB */
  stock: number;
  category: string;
  description: string;
  images: string[];
}

export type AccountRole = "admin" | "user";

export interface PbAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  role: AccountRole;
  created: string;
}

/** @deprecated dùng PbAccount */
export type PbCustomer = PbAccount;

interface OrderStatusHistoryActor {
  userId?: string;
  name: string;
  email?: string;
}

export function isAdminUser() {
  if (!pb.authStore.isValid) return false;
  return pb.authStore.record?.role === "admin";
}

export function mapOrder(r: RecordModel): Order {
  const mappedStatus = mapPbOrderStatus(r.status) as OrderStatus;
  return {
    id: r.id,
    orderCode: fallbackOrderCode(r),
    customerName: r.customer_name as string,
    phone: r.phone as string,
    address: r.address as string,
    note: (r.note as string) || undefined,
    items: r.items as CartItem[],
    total: Number(r.total_price ?? r.total ?? 0),
    status: mappedStatus,
    createdAt: r.created,
    userId: (r.user_id as string) || undefined,
    stockDeducted: r.stock_deducted === true,
    subtotal: r.subtotal != null ? Number(r.subtotal) : undefined,
    vipTierApplied: (r.vip_tier_applied as Order["vipTierApplied"]) || undefined,
    vipDiscountPercent:
      r.vip_discount_percent != null ? Number(r.vip_discount_percent) : undefined,
    vipDiscountAmount:
      r.vip_discount_amount != null ? Number(r.vip_discount_amount) : undefined,
    promoCode: (r.promo_code as string) || undefined,
    promoDiscountPercent:
      r.promo_discount_percent != null ? Number(r.promo_discount_percent) : undefined,
    promoDiscountAmount:
      r.promo_discount_amount != null ? Number(r.promo_discount_amount) : undefined,
    paymentMethod: (r.payment_method as string) || undefined,
    spendCounted: r.vip_spend_counted === true,
  };
}

function mapOrderStatusHistory(r: RecordModel): OrderStatusHistoryItem {
  return {
    id: r.id,
    orderId: (r.order_id as string) || "",
    orderCode: (r.order_code as string) || "",
    fromStatus: r.from_status ? (mapPbOrderStatus(r.from_status) as OrderStatus) : undefined,
    toStatus: mapPbOrderStatus(r.to_status) as OrderStatus,
    editedByUserId: (r.edited_by_user_id as string) || undefined,
    editedByName: (r.edited_by_name as string) || "Không rõ nhân viên",
    editedByEmail: (r.edited_by_email as string) || undefined,
    editedAt: (r.edited_at as string) || r.created,
  };
}

function mapInventoryHistory(r: RecordModel): InventoryHistoryItem {
  return {
    id: r.id,
    productId: (r.product_id as string) || undefined,
    productSlug: (r.product_slug as string) || "",
    productName: (r.product_name as string) || "",
    orderId: (r.order_id as string) || undefined,
    orderCode: (r.order_code as string) || undefined,
    size: (r.size as string) || "",
    quantity: Number(r.quantity ?? 0),
    direction: (r.direction as "in" | "out") === "in" ? "in" : "out",
    reason: ((r.reason as string) || "admin_manual_adjust") as InventoryHistoryItem["reason"],
    stockBefore: Number(r.stock_before ?? 0),
    stockAfter: Number(r.stock_after ?? 0),
    actorUserId: (r.actor_user_id as string) || undefined,
    actorName: (r.actor_name as string) || undefined,
    actorEmail: (r.actor_email as string) || undefined,
    note: (r.note as string) || undefined,
    createdAt: r.created,
  };
}

function parseSizesFromRecord(record: RecordModel): string[] {
  const raw = record.sizes;
  if (Array.isArray(raw)) {
    return raw.map((s) => String(s).trim()).filter(Boolean);
  }
  return [];
}

/** Size từ PB → mock → keys stock_by_size */
export function resolveProductSizes(product: {
  slug: string;
  sizes?: string[];
  stockBySize?: StockBySize;
}): string[] {
  if (product.sizes?.length) return [...product.sizes];
  const mock = getProductBySlug(product.slug);
  if (mock?.sizes?.length) return [...mock.sizes];
  const fromStock = Object.keys(product.stockBySize ?? {}).filter((k) => k !== "*");
  return fromStock;
}

function isImageUrl(value: string) {
  return value.startsWith("http://") || value.startsWith("https://");
}

/** Đọc image_urls từ PB — hỗ trợ JSON array, chuỗi JSON, hoặc URL đơn */
export function parseImageUrls(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item) => String(item).trim())
      .filter(isImageUrl);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        return parseImageUrls(JSON.parse(trimmed));
      } catch {
        return [];
      }
    }
    return isImageUrl(trimmed) ? [trimmed] : [];
  }
  return [];
}

export function mapProduct(r: RecordModel): PbProduct {
  const fileImages = r.images as string[] | undefined;

  let images = parseImageUrls(r.image_urls);
  if (images.length === 0 && fileImages?.length) {
    images = fileImages.map((file) => pb.files.getURL(r, file));
  }

  const stockBySize = parseStockBySizeFromRecord(r);
  const sizes = parseSizesFromRecord(r);

  const mapped = {
    id: r.id,
    name: r.name as string,
    slug: r.slug as string,
    brand: r.brand as string,
    price: r.price as number,
    sale_price: (r.sale_price as number) || undefined,
    category: ((r.category as string) || "").trim(),
    description: (r.description as string) || "",
    images,
    sizes: sizes.length > 0 ? sizes : resolveProductSizes({ slug: r.slug as string, stockBySize }),
    stockBySize,
    stock: totalStockAmount(stockBySize) ?? 0,
  };
  return mapped;
}

function buildProductPayload(data: Omit<PbProduct, "id">) {
  const urlImages = data.images.filter(isImageUrl);
  const payload: Record<string, unknown> = {
    name: data.name,
    slug: data.slug,
    brand: data.brand,
    price: data.price,
    sale_price: data.sale_price ?? null,
    stock_by_size: data.stockBySize,
    stock: totalStockAmount(data.stockBySize) ?? 0,
    sizes: data.sizes,
    category: data.category,
    description: data.description,
    image_urls: urlImages,
  };
  return payload;
}

function parseAccountRole(value: unknown): AccountRole {
  return value === "admin" ? "admin" : "user";
}

export function mapAccount(r: RecordModel): PbAccount {
  return {
    id: r.id,
    name: (r.name as string)?.trim() || "—",
    email: (r.email as string) || "",
    phone: String(r.phone ?? "").replace(/\D/g, ""),
    address: ((r.address as string) || "").trim(),
    role: parseAccountRole(r.role),
    created: r.created,
  };
}

/** @deprecated dùng mapAccount */
export const mapCustomer = mapAccount;

export function dedupeOrdersByCode(orders: Order[]) {
  const byCode = new Map<string, Order>();
  let duplicateCount = 0;

  for (const order of orders) {
    const code = order.orderCode || order.id;
    const existing = byCode.get(code);
    if (!existing) {
      byCode.set(code, order);
      continue;
    }
    duplicateCount++;
    const keepCurrent =
      new Date(order.createdAt).getTime() >=
      new Date(existing.createdAt).getTime();
    byCode.set(code, keepCurrent ? order : existing);
  }

  const deduped = [...byCode.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return { orders: deduped, duplicateCount };
}

export async function fetchAdminStats() {
  const { fetchDashboardStats } = await import("@/lib/dashboard");
  return fetchDashboardStats();
}

export async function fetchAllOrders() {
  const res = await pb.collection("orders").getFullList({ sort: "-created" });
  const deduped = dedupeOrdersByCode(res.map(mapOrder));
  return deduped;
}

function getCurrentOrderStatusActor(): OrderStatusHistoryActor {
  const record = pb.authStore.record as Record<string, unknown> | null;
  if (!record) {
    return { name: "Không rõ nhân viên" };
  }

  const firstName = typeof record.name === "string" ? record.name.trim() : "";
  const fallbackEmail = typeof record.email === "string" ? record.email.trim() : "";

  return {
    userId: typeof record.id === "string" ? record.id : undefined,
    name: firstName || fallbackEmail || "Không rõ nhân viên",
    email: fallbackEmail || undefined,
  };
}

function getCurrentInventoryActor() {
  const actor = getCurrentOrderStatusActor();
  return {
    userId: actor.userId,
    name: actor.name,
    email: actor.email,
  };
}

async function createOrderStatusHistory(params: {
  orderId: string;
  orderCode: string;
  fromStatus?: OrderStatus;
  toStatus: OrderFlowStatus;
}) {
  const actor = getCurrentOrderStatusActor();
  await pb.collection("order_status_history").create({
    order_id: params.orderId,
    order_code: params.orderCode,
    from_status: params.fromStatus ? orderStatusToPb(params.fromStatus as OrderFlowStatus) : "",
    to_status: orderStatusToPb(params.toStatus),
    edited_by_user_id: actor.userId ?? null,
    edited_by_name: actor.name,
    edited_by_email: actor.email ?? "",
    edited_at: new Date().toISOString(),
  });
}

export async function fetchOrderStatusHistory(orderId: string) {
  try {
    const res = await pb.collection("order_status_history").getFullList({
      filter: `order_id = "${orderId}"`,
      sort: "-id",
    });
    return res.map(mapOrderStatusHistory);
  } catch {
    return [];
  }
}

export async function fetchInventoryHistoryByOrder(orderId: string) {
  try {
    const res = await pb.collection("inventory_history").getFullList({
      filter: `order_id = "${orderId}"`,
      sort: "-id",
    });
    return res.map(mapInventoryHistory);
  } catch {
    return [];
  }
}

export async function fetchInventoryHistoryByProduct(productId: string) {
  try {
    const res = await pb.collection("inventory_history").getFullList({
      filter: `product_id = "${productId}"`,
      sort: "-id",
    });
    return res.map(mapInventoryHistory);
  } catch {
    return [];
  }
}

export async function fetchAllInventoryHistory() {
  try {
    const res = await pb.collection("inventory_history").getFullList({
      sort: "-id",
    });
    return res.map(mapInventoryHistory);
  } catch {
    return [];
  }
}

export async function fetchOrderDetail(orderId: string): Promise<AdminOrderDetail> {
  const record = await pb.collection("orders").getOne(orderId);
  const order = mapOrder(record);
  const statusHistory = await fetchOrderStatusHistory(orderId);
  const inventoryHistory = await fetchInventoryHistoryByOrder(orderId);
  return {
    ...order,
    statusHistory,
    inventoryHistory,
  };
}

export async function updateOrderStatus(id: string, status: OrderFlowStatus) {
  const rawRecord = await pb.collection("orders").getOne(id);
  const before = mapOrder(rawRecord);
  const pbStatus = orderStatusToPb(status);

  const patch: Record<string, unknown> = { status: pbStatus };
  if (!String(rawRecord.order_code ?? "").trim()) {
    patch.order_code = `SK-${id.slice(-8).toUpperCase()}`;
  }

  await pb.collection("orders").update(id, patch);

  // Khi admin hủy đơn: hoàn kho ngay (không phụ thuộc PocketBase hook)
  if (status === "cancelled" && Array.isArray(before.items) && before.items.length > 0) {
    try {
      await requestApplyOrderStock(id, before.items, -1, {
        orderCode: before.orderCode,
        reason: "order_cancel_restore",
        actor: getCurrentInventoryActor(),
        note: "Admin hủy đơn hàng",
      });
    } catch {
      // Không chặn thao tác hủy đơn nếu hoàn kho fail (sẽ có tool "Trừ tồn kho" cho xử lý tay)
    }
  }

  try {
    const current = mapOrder(await pb.collection("orders").getOne(id));
    await createOrderStatusHistory({
      orderId: id,
      orderCode: current.orderCode,
      fromStatus: before.status,
      toStatus: status,
    });
  } catch {
    // Không chặn đổi trạng thái khi chưa có collection lịch sử
  }

  await handleVipSpendOnOrderStatusChange(before, status, id);
}

export async function adjustProductStock(
  product: PbProduct,
  updates: Array<{ size: string; delta: number }>,
  note?: string,
  reason: InventoryHistoryReason = "admin_manual_adjust",
) {
  const nextStockBySize = { ...product.stockBySize };
  const historyPayloads: Record<string, unknown>[] = [];
  const actor = getCurrentInventoryActor();

  for (const update of updates) {
    const size = update.size.trim();
    const delta = Math.trunc(update.delta);
    if (!size || delta === 0) continue;

    const current = Number(nextStockBySize[size] ?? 0);
    const next = applyManualStockDelta(current, delta);
    if (current === next) continue;

    nextStockBySize[size] = next;
    historyPayloads.push({
      product_id: product.id,
      product_slug: product.slug,
      product_name: product.name,
      order_id: "",
      order_code: "",
      size,
      quantity: Math.abs(delta),
      direction: delta > 0 ? "in" : "out",
      reason,
      stock_before: current,
      stock_after: next,
      actor_user_id: actor.userId ?? "",
      actor_name: actor.name,
      actor_email: actor.email ?? "",
      note: note?.trim() || "",
    });
  }

  if (historyPayloads.length === 0) {
    return { changed: false };
  }

  await saveProduct(
    {
      ...product,
      stockBySize: nextStockBySize,
      stock: totalStockAmount(nextStockBySize) ?? 0,
    },
    product.id,
  );

  try {
    await Promise.all(
      historyPayloads.map((payload) => pb.collection("inventory_history").create(payload)),
    );
  } catch {
    // Không chặn chỉnh kho nếu collection chưa được tạo
  }

  return { changed: true };
}

export async function fetchAllProducts() {
  const res = await pb.collection("products").getFullList({ sort: "-created" });
  return res.map(mapProduct);
}

export interface ProductsCollectionSchema {
  hasImageUrls: boolean;
  hasStockBySize: boolean;
  hasSizes: boolean;
}

/** Kiểm tra field bắt buộc trên collection products (cần đăng nhập admin) */
export async function getProductsCollectionSchema(): Promise<ProductsCollectionSchema> {
  try {
    const coll = await pb.collections.getOne("products");
    const fields = (coll as { fields?: { name: string }[] }).fields ?? [];
    const names = new Set(fields.map((f) => f.name));
    return {
      hasImageUrls: names.has("image_urls"),
      hasStockBySize: names.has("stock_by_size"),
      hasSizes: names.has("sizes"),
    };
  } catch {
    return { hasImageUrls: false, hasStockBySize: false, hasSizes: false };
  }
}

export async function saveProduct(
  data: Omit<PbProduct, "id">,
  id?: string,
) {
  const urlImages = data.images.filter(isImageUrl);
  const payload = buildProductPayload(data);
  const record = id
    ? await pb.collection("products").update(id, payload)
    : await pb.collection("products").create(payload);
  const mapped = mapProduct(record);
  if (urlImages.length > 0 && mapped.images.length === 0) {
    throw new Error(
      'Ảnh URL chưa lưu được — vào PocketBase Admin → collection products → thêm field JSON tên "image_urls" (mảng URL).',
    );
  }
  return mapped;
}

export async function deleteProduct(id: string) {
  await pb.collection("products").delete(id);
}

/** Đưa ~20 sản phẩm mẫu từ website vào PocketBase (bỏ qua slug đã có) */
export async function seedMockProducts() {
  const existing = await fetchAllProducts();
  const slugs = new Set(existing.map((p) => p.slug));
  let created = 0;

  for (const p of mockProducts) {
    if (slugs.has(p.slug)) continue;
    await saveProduct({
      name: p.name,
      slug: p.slug,
      brand: p.brand,
      price: p.price,
      sale_price: p.salePrice,
      stockBySize: buildStockBySizeForSizes(p.sizes, 10),
      stock: totalStockAmount(buildStockBySizeForSizes(p.sizes, 10)) ?? 0,
      sizes: [...p.sizes],
      category: p.category,
      description: p.description,
      images: p.images,
    });
    created++;
  }

  return created;
}

export interface StockBySizeBackfillResult {
  updated: number;
  skipped: number;
  failed: string[];
}

function needsStockBySizeBackfill(stockBySize: StockBySize): boolean {
  if (!stockBySize || Object.keys(stockBySize).length === 0) return true;
  return isLegacyPoolStock(stockBySize);
}

/** Ghi stock_by_size cho SP đã có trên PB (chia tồn cũ theo size hoặc 10/size) */
export async function backfillStockBySize(): Promise<StockBySizeBackfillResult> {
  const existing = await fetchAllProducts();
  let updated = 0;
  let skipped = 0;
  const failed: string[] = [];

  for (const p of existing) {
    if (!needsStockBySizeBackfill(p.stockBySize)) {
      skipped++;
      continue;
    }

    const sizes = resolveProductSizes(p);
    if (sizes.length === 0) {
      failed.push(`${p.slug}: chưa có danh sách size — thêm size trong form sửa sản phẩm`);
      continue;
    }

    const legacyTotal = p.stock > 0 ? p.stock : 0;
    const perSize =
      legacyTotal > 0 ? Math.max(1, Math.floor(legacyTotal / sizes.length)) : 10;
    const stockBySize = buildStockBySizeForSizes(sizes, perSize);
    const stock = totalStockAmount(stockBySize) ?? 0;

    try {
      await saveProduct(
        {
          name: p.name,
          slug: p.slug,
          brand: p.brand,
          price: p.price,
          sale_price: p.sale_price,
          stockBySize,
          stock,
          sizes,
          category: p.category,
          description: p.description,
          images: p.images,
        },
        p.id,
      );
      updated++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "lỗi không rõ";
      failed.push(`${p.slug}: ${msg}`);
    }
  }

  return { updated, skipped, failed };
}

export async function fetchAllAccounts() {
  const res = await pb.collection("users").getFullList({ sort: "-created" });
  return res.map(mapAccount);
}

/** @deprecated dùng fetchAllAccounts */
export const fetchAllCustomers = fetchAllAccounts;

export interface SaveAccountInput {
  name: string;
  email: string;
  role: AccountRole;
  phone?: string;
  address?: string;
  password?: string;
  passwordConfirm?: string;
}

function buildAccountPayload(data: SaveAccountInput, isCreate: boolean) {
  const payload: Record<string, unknown> = {
    name: data.name.trim(),
    role: data.role,
    phone: (data.phone ?? "").replace(/\D/g, ""),
    address: (data.address ?? "").trim(),
  };

  if (isCreate) {
    payload.email = data.email.trim().toLowerCase();
    payload.emailVisibility = true;
    payload.password = data.password;
    payload.passwordConfirm = data.passwordConfirm;
  } else if (data.password) {
    payload.password = data.password;
    payload.passwordConfirm = data.passwordConfirm ?? data.password;
  }

  return payload;
}

export async function createAccount(data: SaveAccountInput) {
  return mapAccount(
    await pb.collection("users").create(buildAccountPayload(data, true)),
  );
}

export async function updateAccount(id: string, data: SaveAccountInput) {
  return mapAccount(
    await pb.collection("users").update(id, buildAccountPayload(data, false)),
  );
}

export async function deleteAccount(id: string) {
  await pb.collection("users").delete(id);
}

export interface SeedAdminDemoResult {
  createdAccounts: number;
  createdProducts: number;
  createdOrders: number;
  createdStatusHistory: number;
  createdInventoryHistory: number;
}

type DemoAccountSpec = SaveAccountInput & { email: string };

type DemoOrderSpec = {
  orderCode: string;
  userEmail: string;
  customerName: string;
  phone: string;
  address: string;
  note?: string;
  status: OrderFlowStatus;
  items: Array<{ slug: string; size: string; quantity: number }>;
};

const DEMO_ACCOUNT_PASSWORD = "Sportkick123";
const DEMO_IMPORT_NOTE = "seed-demo:initial-stock-import";
const DEMO_ACCOUNTS: DemoAccountSpec[] = [
  {
    name: "SPORTKICK Admin Demo",
    email: "admin.demo@sportkick.local",
    role: "admin",
    phone: "0901000001",
    address: "Hà Nội",
    password: DEMO_ACCOUNT_PASSWORD,
    passwordConfirm: DEMO_ACCOUNT_PASSWORD,
  },
  {
    name: "Nguyễn Minh Khôi",
    email: "khoi.demo@sportkick.local",
    role: "user",
    phone: "0901000002",
    address: "Quận 1, TP.HCM",
    password: DEMO_ACCOUNT_PASSWORD,
    passwordConfirm: DEMO_ACCOUNT_PASSWORD,
  },
  {
    name: "Trần Hải Anh",
    email: "haianh.demo@sportkick.local",
    role: "user",
    phone: "0901000003",
    address: "Cầu Giấy, Hà Nội",
    password: DEMO_ACCOUNT_PASSWORD,
    passwordConfirm: DEMO_ACCOUNT_PASSWORD,
  },
];

const DEMO_ORDERS: DemoOrderSpec[] = [
  {
    orderCode: "SEED-SK-001",
    userEmail: "khoi.demo@sportkick.local",
    customerName: "Nguyễn Minh Khôi",
    phone: "0901000002",
    address: "Quận 1, TP.HCM",
    note: "Seed demo - chờ xác nhận",
    status: "pending",
    items: [{ slug: "nike-phantom-gx-elite-fg", size: "42", quantity: 1 }],
  },
  {
    orderCode: "SEED-SK-002",
    userEmail: "khoi.demo@sportkick.local",
    customerName: "Nguyễn Minh Khôi",
    phone: "0901000002",
    address: "Quận 1, TP.HCM",
    note: "Seed demo - đang xử lý",
    status: "processing",
    items: [{ slug: "ao-argentina-2024-san-nha", size: "M", quantity: 2 }],
  },
  {
    orderCode: "SEED-SK-003",
    userEmail: "haianh.demo@sportkick.local",
    customerName: "Trần Hải Anh",
    phone: "0901000003",
    address: "Cầu Giấy, Hà Nội",
    note: "Seed demo - đang giao",
    status: "shipping",
    items: [{ slug: "nike-flight-ball", size: "Free size", quantity: 1 }],
  },
  {
    orderCode: "SEED-SK-004",
    userEmail: "haianh.demo@sportkick.local",
    customerName: "Trần Hải Anh",
    phone: "0901000003",
    address: "Cầu Giấy, Hà Nội",
    note: "Seed demo - giao thành công",
    status: "completed",
    items: [
      { slug: "ao-barcelona-2025-san-nha", size: "L", quantity: 1 },
      { slug: "nike-squad-socks-3-pack", size: "M", quantity: 1 },
    ],
  },
  {
    orderCode: "SEED-SK-005",
    userEmail: "khoi.demo@sportkick.local",
    customerName: "Nguyễn Minh Khôi",
    phone: "0901000002",
    address: "Quận 1, TP.HCM",
    note: "Seed demo - khách đổi ý, đã hoàn kho",
    status: "cancelled",
    items: [{ slug: "puma-future-ultimate-ag", size: "41", quantity: 1 }],
  },
];

function orderTrailForStatus(status: OrderFlowStatus): OrderFlowStatus[] {
  switch (status) {
    case "processing":
      return ["pending", "processing"];
    case "shipping":
      return ["pending", "processing", "shipping"];
    case "completed":
      return ["pending", "processing", "shipping", "completed"];
    case "cancelled":
      return ["pending", "cancelled"];
    default:
      return ["pending"];
  }
}

function firstUsableSize(product: PbProduct, preferred: string) {
  if (product.sizes.includes(preferred)) return preferred;
  return product.sizes[0] ?? preferred;
}

async function createInventoryHistoryRecord(payload: Record<string, unknown>) {
  try {
    await pb.collection("inventory_history").create(payload);
    return true;
  } catch {
    return false;
  }
}

async function createStatusHistoryRecord(params: {
  orderId: string;
  orderCode: string;
  fromStatus?: OrderStatus;
  toStatus: OrderFlowStatus;
}) {
  try {
    await createOrderStatusHistory(params);
    return true;
  } catch {
    return false;
  }
}

async function createSeedOrderRecord(payload: Record<string, unknown>) {
  try {
    return await pb.collection("orders").create(payload);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes("stock_deducted") || error.message.includes("Failed to load the submitted data"))
    ) {
      const { stock_deducted: _ignored, ...fallbackPayload } = payload;
      return pb.collection("orders").create(fallbackPayload);
    }
    throw error;
  }
}

async function updateSeedProductStock(params: {
  product: PbProduct;
  size: string;
  delta: number;
  reason: InventoryHistoryReason;
  note: string;
  orderId?: string;
  orderCode?: string;
}) {
  const size = params.size.trim();
  const current = Number(params.product.stockBySize[size] ?? 0);
  const next =
    params.delta >= 0
      ? applyManualStockDelta(current, params.delta)
      : applyManualStockDelta(current, params.delta);
  if (current === next) {
    return { product: params.product, historyCreated: 0 };
  }

  const nextStockBySize = {
    ...params.product.stockBySize,
    [size]: next,
  };

  const saved = await saveProduct(
    {
      ...params.product,
      stockBySize: nextStockBySize,
      stock: totalStockAmount(nextStockBySize) ?? 0,
    },
    params.product.id,
  );

  const created = await createInventoryHistoryRecord({
    product_id: params.product.id,
    product_slug: params.product.slug,
    product_name: params.product.name,
    order_id: params.orderId ?? "",
    order_code: params.orderCode ?? "",
    size,
    quantity: Math.abs(params.delta),
    direction: params.delta >= 0 ? "in" : "out",
    reason: params.reason,
    stock_before: current,
    stock_after: next,
    actor_user_id: getCurrentInventoryActor().userId ?? "",
    actor_name: getCurrentInventoryActor().name,
    actor_email: getCurrentInventoryActor().email ?? "",
    note: params.note,
  });

  return { product: saved, historyCreated: created ? 1 : 0 };
}

export async function seedAdminDemoData(): Promise<SeedAdminDemoResult> {
  let createdAccounts = 0;
  let createdProducts = 0;
  let createdOrders = 0;
  let createdStatusHistory = 0;
  let createdInventoryHistory = 0;

  const existingAccounts = await fetchAllAccounts().catch(() => []);
  const accountByEmail = new Map(existingAccounts.map((account) => [account.email.toLowerCase(), account]));

  for (const account of DEMO_ACCOUNTS) {
    if (accountByEmail.has(account.email.toLowerCase())) continue;
    await createAccount(account);
    createdAccounts++;
  }

  createdProducts = await seedMockProducts();

  let products = await fetchAllProducts();
  const productBySlug = new Map(products.map((product) => [product.slug, product]));

  try {
    const existingImport = await pb.collection("inventory_history").getFirstListItem(
      `note = "${DEMO_IMPORT_NOTE}"`,
    );
    if (!existingImport?.id) {
      // no-op
    }
  } catch {
    const importProduct = productBySlug.get("ao-argentina-2024-san-nha");
    if (importProduct) {
      const importSize = firstUsableSize(importProduct, "M");
      const importResult = await updateSeedProductStock({
        product: importProduct,
        size: importSize,
        delta: 6,
        reason: "stock_import",
        note: DEMO_IMPORT_NOTE,
      });
      productBySlug.set(importResult.product.slug, importResult.product);
      createdInventoryHistory += importResult.historyCreated;
    }
  }

  const refreshedAccounts = await fetchAllAccounts().catch(() => []);
  const userIdByEmail = new Map(
    refreshedAccounts.map((account) => [account.email.toLowerCase(), account.id]),
  );

  const existingOrders = await fetchAllOrders().catch(() => ({ orders: [], duplicateCount: 0 }));
  const existingCodes = new Set(existingOrders.orders.map((order) => order.orderCode));

  for (const demoOrder of DEMO_ORDERS) {
    if (existingCodes.has(demoOrder.orderCode)) continue;

    const builtItems = demoOrder.items.map((item) => {
      const product = productBySlug.get(item.slug);
      if (!product) {
        throw new Error(`Thiếu sản phẩm mẫu ${item.slug}. Hãy seed products trước.`);
      }
      const size = firstUsableSize(product, item.size);
      const price = product.sale_price ?? product.price;
      return {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        image: product.images[0] ?? "",
        size,
        price,
        quantity: item.quantity,
      };
    });

    const totalPrice = builtItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const record = await createSeedOrderRecord({
      order_code: demoOrder.orderCode,
      customer_name: demoOrder.customerName,
      phone: demoOrder.phone,
      address: demoOrder.address,
      note: demoOrder.note ?? "",
      items: builtItems,
      total_price: totalPrice,
      status: orderStatusToPb(demoOrder.status),
      user_id: userIdByEmail.get(demoOrder.userEmail.toLowerCase()) ?? "",
      stock_deducted: demoOrder.status === "cancelled" ? false : true,
    });
    createdOrders++;

    const trail = orderTrailForStatus(demoOrder.status);
    for (let index = 0; index < trail.length; index++) {
      const toStatus = trail[index];
      const fromStatus = index === 0 ? undefined : (trail[index - 1] as OrderStatus);
      const created = await createStatusHistoryRecord({
        orderId: record.id,
        orderCode: demoOrder.orderCode,
        fromStatus,
        toStatus,
      });
      if (created) createdStatusHistory++;
    }

    for (const item of builtItems) {
      const product = productBySlug.get(item.slug);
      if (!product) continue;

      const deductResult = await updateSeedProductStock({
        product,
        size: item.size,
        delta: -item.quantity,
        reason: "order_deduct",
        note: `seed-demo:${demoOrder.orderCode}:deduct`,
        orderId: record.id,
        orderCode: demoOrder.orderCode,
      });
      productBySlug.set(deductResult.product.slug, deductResult.product);
      createdInventoryHistory += deductResult.historyCreated;

      if (demoOrder.status === "cancelled") {
        const restoreResult = await updateSeedProductStock({
          product: deductResult.product,
          size: item.size,
          delta: item.quantity,
          reason: "order_cancel_restore",
          note: `seed-demo:${demoOrder.orderCode}:restore`,
          orderId: record.id,
          orderCode: demoOrder.orderCode,
        });
        productBySlug.set(restoreResult.product.slug, restoreResult.product);
        createdInventoryHistory += restoreResult.historyCreated;
      }
    }
  }

  return {
    createdAccounts,
    createdProducts,
    createdOrders,
    createdStatusHistory,
    createdInventoryHistory,
  };
}

export function formatRevenue(amount: number) {
  return formatPrice(amount);
}
