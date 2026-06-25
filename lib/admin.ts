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
    orderCode: r.order_code as string,
    customerName: r.customer_name as string,
    phone: r.phone as string,
    address: r.address as string,
    note: (r.note as string) || undefined,
    items: r.items as CartItem[],
    total: Number(r.total_price ?? r.total ?? 0),
    status: mappedStatus,
    createdAt: r.created,
    stockDeducted: r.stock_deducted === true,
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

function dedupeOrdersByCode(orders: Order[]) {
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
  const [orders, products, users] = await Promise.all([
    pb.collection("orders").getFullList({ sort: "-created" }),
    pb.collection("products").getFullList(),
    pb.collection("users").getFullList(),
  ]);

  const { orders: mapped } = dedupeOrdersByCode(orders.map(mapOrder));
  const mappedProducts = products.map(mapProduct);
  const revenue = mapped
    .filter((o) => o.status === "completed")
    .reduce((sum, o) => sum + o.total, 0);
  const cancelledOrderCount = mapped.filter((o) => o.status === "cancelled").length;
  const lowStockCount = mappedProducts.filter((product) => {
    const stock = product.stock ?? 0;
    return stock > 0 && stock <= 5;
  }).length;
  const outOfStockCount = mappedProducts.filter((product) => (product.stock ?? 0) <= 0).length;

  return {
    revenue,
    productCount: products.length,
    orderCount: mapped.length,
    customerCount: users.length,
    cancelledOrderCount,
    lowStockCount,
    outOfStockCount,
    latestOrders: mapped.slice(0, 5),
  };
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
      sort: "-created",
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
      sort: "-created",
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
      sort: "-created",
    });
    return res.map(mapInventoryHistory);
  } catch {
    return [];
  }
}

export async function fetchAllInventoryHistory() {
  try {
    const res = await pb.collection("inventory_history").getFullList({
      sort: "-created",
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
  const before = mapOrder(await pb.collection("orders").getOne(id));
  const pbStatus = orderStatusToPb(status);

  await pb.collection("orders").update(id, { status: pbStatus });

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

export function formatRevenue(amount: number) {
  return formatPrice(amount);
}
