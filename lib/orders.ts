import pb, { pbErrorMessage, refreshAuth } from "@/lib/pocketbase";
import { enrichCartItemsStock, validateOrderStock } from "@/lib/inventory";
import { requestApplyOrderStock } from "@/lib/apply-order-stock";
import { useOrdersStore } from "@/lib/store/orders";
import { getCurrentUserProfile } from "@/lib/user-profile";
import { computeOrderPricing, type AppliedPromo } from "@/lib/promo/pricing";
import type { PaymentMethodId } from "@/lib/payment-methods";
import { redeemPromoCode, validatePromoCode } from "@/lib/promo/client";
import { mapVipProfile } from "@/lib/vip/user";
import { isVipCustomerRecord } from "@/lib/vip/eligibility";
import { mergeOrderLists, reconcileLocalOrdersWithRemote, fallbackOrderCode } from "@/lib/orders-merge";
import type { CartItem, Order, OrderStatus } from "@/lib/types";
import type { RecordModel } from "pocketbase";

/** Luồng trạng thái chuẩn (key nội bộ) */
export const ORDER_FLOW = [
  "pending",
  "processing",
  "shipping",
  "completed",
  "cancelled",
] as const;

export type OrderFlowStatus = (typeof ORDER_FLOW)[number];

/** Nhãn hiển thị trên UI (tiếng Việt) */
const STATUS_LABELS: Record<OrderFlowStatus, string> = {
  pending: "Chờ xử lý",
  processing: "Đang xử lý",
  shipping: "Đang giao",
  completed: "Đã giao thành công",
  cancelled: "Đã hủy",
};

/** Giá trị ghi lên PocketBase (tiếng Việt — khớp field Select trên PB) */
const STATUS_TO_PB: Record<OrderFlowStatus, string> = {
  pending: "Chờ xử lý",
  processing: "Đang xử lý",
  shipping: "Đang giao",
  completed: "Đã giao thành công",
  cancelled: "Đã hủy",
};

const STATUS_FROM_PB: Record<string, OrderFlowStatus> = {
  pending: "pending",
  processing: "processing",
  shipping: "shipping",
  completed: "completed",
  cancelled: "cancelled",
  canceled: "cancelled",
  "chờ xử lý": "pending",
  "đang xử lý": "processing",
  "đang giao": "shipping",
  "đã giao thành công": "completed",
  "đã hủy": "cancelled",
};

export const PB_ORDER_STATUS_VALUES = Object.values(STATUS_TO_PB);

function isOrderFlowStatus(value: string): value is OrderFlowStatus {
  return (ORDER_FLOW as readonly string[]).includes(value);
}

export function normalizeOrderStatus(raw: unknown): OrderFlowStatus {
  const key = String(raw ?? "")
    .trim()
    .toLowerCase();
  const normalized = STATUS_FROM_PB[key];
  if (normalized) return normalized;
  return "pending";
}

export function orderStatusToPb(status: OrderFlowStatus): string {
  return STATUS_TO_PB[status];
}

export function orderStatusLabel(raw: unknown): string {
  const key = String(raw ?? "").trim();
  if (isOrderFlowStatus(key)) return STATUS_LABELS[key];
  return STATUS_LABELS[normalizeOrderStatus(raw)];
}

/** @deprecated Dùng orderStatusLabel() */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: STATUS_LABELS.pending,
  processing: STATUS_LABELS.processing,
  shipping: STATUS_LABELS.shipping,
  completed: STATUS_LABELS.completed,
  cancelled: STATUS_LABELS.cancelled,
  paid: "Đã thanh toán",
  confirmed: "Đã xác nhận",
  delivered: "Đã giao",
};

export const mapPbOrderStatus = normalizeOrderStatus;

function normalizePhone(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 9) digits = `0${digits}`;
  return digits;
}

function phoneMatches(a: string, b: string) {
  const left = normalizePhone(a);
  const right = normalizePhone(b);
  if (!left || !right) return false;
  return left === right;
}

function phoneFilterVariants(phone: string) {
  const normalized = normalizePhone(phone);
  if (!normalized) return [];
  const variants = new Set<string>([normalized]);
  if (normalized.startsWith("0")) variants.add(normalized.slice(1));
  return [...variants];
}

function buildPhonePbFilter(phone: string) {
  const parts: string[] = [];
  for (const variant of phoneFilterVariants(phone)) {
    parts.push(`phone = "${variant}"`);
    if (/^\d+$/.test(variant)) parts.push(`phone = ${Number(variant)}`);
    if (variant.startsWith("0")) {
      const withoutZero = variant.slice(1);
      if (withoutZero) parts.push(`phone = ${Number(withoutZero)}`);
    }
  }
  return parts.length > 1 ? `(${parts.join(" || ")})` : parts[0] ?? "";
}

async function fetchOrdersFromPbByPhone(phone: string): Promise<Order[]> {
  const filter = buildPhonePbFilter(phone);
  if (!filter) return [];
  const res = await pb.collection("orders").getList(1, 50, {
    filter,
    sort: "-created",
  });
  return res.items.map((r) => mapPbOrderRecord(r));
}

function genOrderCode() {
  return `SK${Date.now().toString(36).toUpperCase().slice(-8)}`;
}

interface SubmitOrderInput {
  customerName: string;
  phone: string;
  address: string;
  note?: string;
  items: CartItem[];
  total?: number;
  promo?: AppliedPromo | null;
  paymentMethod?: PaymentMethodId;
}

function orderToPbPayload(order: Order) {
  const payload: Record<string, unknown> = {
    order_code: order.orderCode,
    customer_name: order.customerName,
    phone: order.phone,
    address: order.address,
    note: order.note ?? "",
    items: order.items.map((item) => ({
      productId: item.productId,
      slug: item.slug,
      name: item.name,
      image: item.image,
      size: item.size,
      price: item.price,
      basePrice: item.basePrice ?? item.price,
      quantity: item.quantity,
    })),
    total_price: order.total,
    status: orderStatusToPb(normalizeOrderStatus(order.status)),
  };
  if (order.userId) payload.user_id = order.userId;
  if (order.subtotal != null) payload.subtotal = order.subtotal;
  if (order.vipTierApplied) payload.vip_tier_applied = order.vipTierApplied;
  if (order.vipDiscountPercent != null) payload.vip_discount_percent = order.vipDiscountPercent;
  if (order.vipDiscountAmount != null) payload.vip_discount_amount = order.vipDiscountAmount;
  if (order.promoCode) payload.promo_code = order.promoCode;
  if (order.promoDiscountPercent != null)
    payload.promo_discount_percent = order.promoDiscountPercent;
  if (order.promoDiscountAmount != null) payload.promo_discount_amount = order.promoDiscountAmount;
  if (order.paymentMethod) payload.payment_method = order.paymentMethod;
  if (order.spendCounted != null) payload.vip_spend_counted = order.spendCounted;
  return payload;
}

function mapPbOrderRecord(r: RecordModel): Order {
  return {
    id: r.id,
    orderCode: fallbackOrderCode(r),
    customerName: r.customer_name as string,
    phone: normalizePhone(String(r.phone ?? "")),
    address: r.address as string,
    note: (r.note as string) || undefined,
    items: r.items as CartItem[],
    total: Number(r.total_price ?? r.total ?? 0),
    status: normalizeOrderStatus(r.status) as OrderStatus,
    createdAt: r.created,
    userId: (r.user_id as string) || undefined,
    pbSynced: true,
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

async function createOrderOnPb(order: Order) {
  return pb.collection("orders").create(orderToPbPayload(order));
}

async function getExistingOrderCodes() {
  const res = await pb.collection("orders").getFullList({ fields: "order_code" });
  return new Set(res.map((r) => r.order_code as string).filter(Boolean));
}

export async function pushOrderToPocketBase(order: Order) {
  const existing = await getExistingOrderCodes();
  if (existing.has(order.orderCode)) {
    const found = await pb.collection("orders").getFirstListItem(
      `order_code = "${order.orderCode}"`,
    );
    return found.id;
  }
  const record = await createOrderOnPb(order);
  return record.id;
}

export interface SubmitOrderResult {
  order: Order;
  savedRemote: boolean;
  stockApplied: boolean;
  stockError?: string;
}

export class InsufficientStockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsufficientStockError";
  }
}

export function isInsufficientStockError(err: unknown): err is InsufficientStockError {
  return err instanceof InsufficientStockError;
}

export async function submitOrder(input: SubmitOrderInput): Promise<SubmitOrderResult> {
  const itemsWithStock = await enrichCartItemsStock(input.items);
  const stockCheck = await validateOrderStock(itemsWithStock);
  if (!stockCheck.ok) {
    throw new InsufficientStockError(stockCheck.message);
  }

  const phone = normalizePhone(input.phone);
  await refreshAuth();
  const userId =
    pb.authStore.isValid && pb.authStore.record?.id
      ? (pb.authStore.record.id as string)
      : undefined;

  const isVip = !!(userId && isVipCustomerRecord(pb.authStore.record));
  const vipTier = isVip ? mapVipProfile(pb.authStore.record!).vipTier : undefined;

  let promo = input.promo ?? null;
  if (promo) {
    if (!userId) {
      throw new Error("Vui lòng đăng nhập để dùng mã ưu đãi");
    }
    try {
      const fresh = await validatePromoCode(promo.code);
      promo = {
        promoId: fresh.promoId,
        code: fresh.code,
        percent: fresh.percent,
      };
    } catch (err) {
      throw new Error(
        err instanceof Error ? err.message : "Mã ưu đãi không còn hợp lệ",
      );
    }
  }

  const pricing = computeOrderPricing(itemsWithStock, {
    isVip,
    vipTier,
    promo,
  });

  const order: Order = {
    id: crypto.randomUUID(),
    orderCode: genOrderCode(),
    customerName: input.customerName.trim(),
    phone,
    address: input.address.trim(),
    note: input.note?.trim() || undefined,
    items: pricing.items,
    subtotal: pricing.subtotal,
    total: pricing.total,
    vipTierApplied: pricing.vipTier,
    vipDiscountPercent: pricing.vipDiscountPercent,
    vipDiscountAmount: pricing.vipDiscountAmount,
    promoCode: pricing.promoCode,
    promoDiscountPercent: pricing.promoDiscountPercent,
    promoDiscountAmount: pricing.promoDiscountAmount,
    paymentMethod: input.paymentMethod,
    status: "pending",
    createdAt: new Date().toISOString(),
    userId,
    pbSynced: false,
    spendCounted: false,
  };

  let savedRemote = false;
  let stockApplied = false;
  let stockError: string | undefined;
  try {
    order.id = await pushOrderToPocketBase(order);
    savedRemote = true;
    order.pbSynced = true;
    const stockResult = await requestApplyOrderStock(order.id, pricing.items, 1, {
      orderCode: order.orderCode,
      reason: "order_deduct",
    });
    stockApplied = stockResult.ok && (stockResult.changed ?? true);
    if (!stockResult.ok) {
      stockError = stockResult.error;
    }
  } catch (err) {
    if (isInsufficientStockError(err)) throw err;
    useOrdersStore.getState().addOrder(order);
  }

  if (userId) {
    const store = useOrdersStore.getState();
    if (savedRemote) {
      store.removeByOrderCodes([order.orderCode]);
      if (promo?.promoId) {
        await redeemPromoCode(promo.promoId);
      }
    } else if (typeof store.rememberMyOrder === "function") {
      store.rememberMyOrder({ ...order, userId, pbSynced: false });
    } else {
      store.addOrder({ ...order, userId, pbSynced: false });
    }
  }

  return { order, savedRemote, stockApplied, stockError };
}

export async function syncLocalOrdersToPocketBase() {
  const local = useOrdersStore.getState().getUnsynced();
  if (local.length === 0) return { synced: 0, cleared: 0, errors: [] as string[] };

  let existing: Set<string>;
  try {
    existing = await getExistingOrderCodes();
  } catch (err) {
    const msg =
      pbErrorMessage(err) ?? "Không lấy được danh sách đơn từ PocketBase";
    return { synced: 0, cleared: 0, errors: [msg] };
  }

  let synced = 0;
  const errors: string[] = [];
  const syncedCodes: string[] = [];

  for (const order of local) {
    if (existing.has(order.orderCode)) {
      syncedCodes.push(order.orderCode);
      continue;
    }
    try {
      const record = await createOrderOnPb(order);
      existing.add(order.orderCode);
      synced++;
      syncedCodes.push(order.orderCode);
      await requestApplyOrderStock(record.id, order.items, 1, {
        orderCode: order.orderCode,
        reason: "order_deduct",
      });
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg && !errors.includes(msg)) errors.push(msg);
    }
  }

  if (syncedCodes.length > 0) {
    useOrdersStore.getState().removeByOrderCodes(syncedCodes);
  }

  return { synced, cleared: syncedCodes.length, errors };
}

export async function fetchOrdersByPhone(phone: string): Promise<Order[]> {
  const normalized = normalizePhone(phone);
  if (!normalized) return [];

  const local = useOrdersStore
    .getState()
    .orders.filter((o) => phoneMatches(o.phone, normalized));

  try {
    const remote = await fetchOrdersFromPbByPhone(normalized);
    const merged = mergeOrderLists(remote, local);
    useOrdersStore.setState({
      orders: reconcileLocalOrdersWithRemote(remote, useOrdersStore.getState().orders),
    });
    return merged;
  } catch {
    return local.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }
}

/** Đơn của tài khoản đang đăng nhập (theo user_id + SĐT hồ sơ) */
export async function fetchOrdersForCurrentUser(): Promise<Order[]> {
  if (!pb.authStore.isValid || !pb.authStore.record?.id) return [];

  const userId = pb.authStore.record.id as string;
  const profile = getCurrentUserProfile();
  const phone = normalizePhone(profile?.phone ?? "");
  const store = useOrdersStore.getState();
  const local =
    typeof store.getMyOrders === "function"
      ? store.getMyOrders(userId, phone || undefined)
      : store.orders.filter(
          (o) => o.userId === userId || (!!phone && phoneMatches(o.phone, phone)),
        );

  const remoteByCode = new Map<string, Order>();

  if (phone) {
    try {
      for (const order of await fetchOrdersFromPbByPhone(phone)) {
        remoteByCode.set(order.orderCode, order);
      }
    } catch {
      // PB có thể chưa cho phép list — vẫn dùng đơn local
    }
  }

  if (remoteByCode.size === 0) {
    try {
      const res = await pb.collection("orders").getList(1, 50, {
        filter: `user_id = "${userId}"`,
        sort: "-created",
      });
      for (const order of res.items.map((r) => mapPbOrderRecord(r))) {
        remoteByCode.set(order.orderCode, order);
      }
    } catch {
      // user_id có thể chưa có trên collection orders
    }
  }

  const merged = mergeOrderLists([...remoteByCode.values()], local);
  useOrdersStore.setState({
    orders: reconcileLocalOrdersWithRemote([...remoteByCode.values()], store.orders),
  });
  return merged;
}

export { pbErrorMessage };
