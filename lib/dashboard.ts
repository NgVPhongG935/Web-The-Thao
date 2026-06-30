import pb from "@/lib/pocketbase";
import { dedupeOrdersByCode, mapOrder, mapProduct } from "@/lib/admin";
import { getTierLabel, type VipTier } from "@/lib/vip/tiers";
import type { Order, StockBySize } from "@/lib/types";
import { ORDER_FLOW, type OrderFlowStatus } from "@/lib/orders";

const REVENUE_STATUSES = new Set<Order["status"]>(["completed", "delivered"]);
const TZ = "Asia/Ho_Chi_Minh";

export interface LowStockItem {
  productId: string;
  productSlug: string;
  productName: string;
  size: string;
  quantity: number;
  level: "out" | "low";
}

export interface VipTierRow {
  tier: string;
  label: string;
  customerCount: number;
  totalLifetimeSpend: number;
}

export interface DashboardStats {
  revenueToday: number;
  revenue7d: number;
  revenue30d: number;
  revenueAllTime: number;
  ordersByStatus: Record<OrderFlowStatus, number>;
  vipBreakdown: VipTierRow[];
  lowStockItems: LowStockItem[];
  productCount: number;
  orderCount: number;
  customerCount: number;
  cancelledOrderCount: number;
  outOfStockCount: number;
  latestOrders: Order[];
}

function startOfTodayInTz(): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  const d = parts.find((p) => p.type === "day")!.value;
  return new Date(`${y}-${m}-${d}T00:00:00+07:00`);
}

function isRevenueOrder(o: Order) {
  return REVENUE_STATUSES.has(o.status);
}

function sumRevenue(orders: Order[], since?: Date) {
  return orders
    .filter((o) => isRevenueOrder(o) && (!since || new Date(o.createdAt) >= since))
    .reduce((s, o) => s + o.total, 0);
}

function collectLowStock(products: ReturnType<typeof mapProduct>[]) {
  const items: LowStockItem[] = [];
  for (const p of products) {
    const bySize: StockBySize | undefined = p.stockBySize;
    if (bySize && Object.keys(bySize).length > 0) {
      for (const [size, qty] of Object.entries(bySize)) {
        const q = Number(qty);
        if (q <= 2) {
          items.push({
            productId: p.id,
            productSlug: p.slug,
            productName: p.name,
            size,
            quantity: q,
            level: q <= 0 ? "out" : "low",
          });
        }
      }
    } else if ((p.stock ?? 0) <= 2) {
      items.push({
        productId: p.id,
        productSlug: p.slug,
        productName: p.name,
        size: "Tổng",
        quantity: p.stock ?? 0,
        level: (p.stock ?? 0) <= 0 ? "out" : "low",
      });
    }
  }
  return items.sort((a, b) => a.quantity - b.quantity).slice(0, 10);
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const [ordersRaw, productsRaw, usersRaw] = await Promise.all([
    pb.collection("orders").getFullList({ sort: "-id" }),
    pb.collection("products").getFullList({ sort: "-id" }),
    pb.collection("users").getFullList({ sort: "-id" }),
  ]);

  const { orders } = dedupeOrdersByCode(ordersRaw.map(mapOrder));
  const products = productsRaw.map(mapProduct);
  const customers = usersRaw.filter((u) => String(u.role ?? "") !== "admin");

  const todayStart = startOfTodayInTz();
  const d7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const d30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const ordersByStatus = Object.fromEntries(
    ORDER_FLOW.map((s) => [s, 0]),
  ) as Record<OrderFlowStatus, number>;
  for (const o of orders) {
    if (o.status in ordersByStatus) {
      ordersByStatus[o.status as OrderFlowStatus]++;
    }
  }

  const tierKeys = ["none", "member", "silver", "gold", "diamond"] as const;
  const vipBreakdown: VipTierRow[] = tierKeys.map((tier) => {
    const rows = customers.filter((u) => String(u.vip_tier ?? "none") === tier);
    return {
      tier,
      label: getTierLabel(tier as VipTier),
      customerCount: rows.length,
      totalLifetimeSpend: rows.reduce((s, u) => s + Number(u.lifetime_spend ?? 0), 0),
    };
  });

  const outOfStockCount = products.filter((p) => (p.stock ?? 0) <= 0).length;

  return {
    revenueToday: sumRevenue(orders, todayStart),
    revenue7d: sumRevenue(orders, d7),
    revenue30d: sumRevenue(orders, d30),
    revenueAllTime: sumRevenue(orders),
    ordersByStatus,
    vipBreakdown,
    lowStockItems: collectLowStock(products),
    productCount: products.length,
    orderCount: orders.length,
    customerCount: customers.length,
    cancelledOrderCount: ordersByStatus.cancelled,
    outOfStockCount,
    latestOrders: orders.slice(0, 5),
  };
}
