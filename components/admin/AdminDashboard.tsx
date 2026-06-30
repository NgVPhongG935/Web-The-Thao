"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Crown,
  Gem,
  LayoutDashboard,
  Loader2,
  Package,
  PackageX,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardTitle, CardValue } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fetchDashboardStats, type DashboardStats } from "@/lib/dashboard";
import { formatRevenue, seedAdminDemoData } from "@/lib/admin";
import { ORDER_FLOW, orderStatusLabel } from "@/lib/orders";
import { formatPrice } from "@/lib/format";
import type { Order } from "@/lib/types";
import { pbErrorMessage } from "@/lib/pocketbase";
import { cn } from "@/lib/utils";

const panelClass =
  "rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-white/[0.02] shadow-[0_20px_50px_rgba(0,0,0,0.25)]";

function getStatusBadgeClass(status: Order["status"]) {
  switch (status) {
    case "completed":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-200";
    case "processing":
    case "shipping":
      return "border-sky-500/30 bg-sky-500/10 text-sky-200";
    case "cancelled":
      return "border-rose-500/30 bg-rose-500/10 text-rose-200";
    default:
      return "border-white/10 bg-white/[0.06] text-zinc-200";
  }
}

const ORDER_STATUS_META: Record<
  (typeof ORDER_FLOW)[number],
  { icon: typeof Clock; tone: string; bg: string }
> = {
  pending: { icon: Clock, tone: "text-amber-200", bg: "bg-amber-500/10 border-amber-500/20" },
  processing: { icon: Loader2, tone: "text-sky-200", bg: "bg-sky-500/10 border-sky-500/20" },
  shipping: { icon: Truck, tone: "text-indigo-200", bg: "bg-indigo-500/10 border-indigo-500/20" },
  completed: { icon: CheckCircle2, tone: "text-emerald-200", bg: "bg-emerald-500/10 border-emerald-500/20" },
  cancelled: { icon: XCircle, tone: "text-rose-200", bg: "bg-rose-500/10 border-rose-500/20" },
};

const REVENUE_META = [
  { label: "Hôm nay", icon: Calendar, accent: "from-emerald-500/20 to-emerald-500/5 text-emerald-300" },
  { label: "7 ngày", icon: CalendarDays, accent: "from-sky-500/20 to-sky-500/5 text-sky-300" },
  { label: "30 ngày", icon: TrendingUp, accent: "from-violet-500/20 to-violet-500/5 text-violet-300" },
  { label: "Tất cả", icon: Banknote, accent: "from-amber-500/20 to-amber-500/5 text-amber-300" },
] as const;

function tierIcon(tier: string) {
  if (tier === "diamond") return Gem;
  if (tier === "gold") return Crown;
  return Sparkles;
}

function DashboardLoadingState() {
  return (
    <div className="space-y-6">
      <div className="h-24 rounded-2xl bg-white/[0.04] animate-pulse" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className={cn(panelClass, "min-h-32 animate-pulse")} />
        ))}
      </div>
    </div>
  );
}

export function AdminDashboard({
  onViewOrders,
  onViewVip,
  onViewProducts,
}: {
  onViewOrders?: () => void;
  onViewVip?: () => void;
  onViewProducts?: () => void;
}) {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [seeding, setSeeding] = useState(false);

  const load = useCallback(() => {
    fetchDashboardStats()
      .then(setStats)
      .catch((e) => {
        const msg = pbErrorMessage(e);
        if (msg) toast.error(msg);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const result = await seedAdminDemoData();
      toast.success(
        `Seed xong: +${result.createdAccounts} tài khoản, +${result.createdProducts} sản phẩm, +${result.createdOrders} đơn`,
      );
      load();
    } catch (e) {
      const msg = pbErrorMessage(e);
      if (msg) toast.error(msg);
    } finally {
      setSeeding(false);
    }
  };

  if (!stats) return <DashboardLoadingState />;

  const revenueCards = REVENUE_META.map((meta, index) => ({
    ...meta,
    value: [stats.revenueToday, stats.revenue7d, stats.revenue30d, stats.revenueAllTime][index],
  }));

  return (
    <div className="space-y-6">
      <section
        className={cn(
          panelClass,
          "relative overflow-hidden p-6 sm:p-7",
        )}
      >
        <div className="pointer-events-none absolute -right-8 -top-8 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06]">
              <LayoutDashboard className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-semibold tracking-tight text-zinc-50">
                Tổng quan vận hành
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                Doanh thu đơn hoàn tất · theo dõi đơn, VIP và tồn kho
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-zinc-300">
                  <ShoppingBag className="h-3.5 w-3.5 text-sky-400" />
                  {stats.orderCount} đơn
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-zinc-300">
                  <Users className="h-3.5 w-3.5 text-emerald-400" />
                  {stats.customerCount} khách
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/20 px-3 py-1 text-xs text-zinc-300">
                  <Package className="h-3.5 w-3.5 text-amber-400" />
                  {stats.productCount} sản phẩm
                </span>
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleSeedDemo}
            disabled={seeding}
            className="shrink-0 rounded-xl border-white/10 bg-white/[0.04] text-zinc-100 hover:bg-white/[0.08]"
          >
            {seeding ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Đang nạp...
              </>
            ) : (
              "Nạp demo"
            )}
          </Button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {revenueCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className={cn(panelClass, "border-0 p-0")}>
              <div className="relative p-5">
                <div
                  className={cn(
                    "mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br",
                    card.accent,
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <CardTitle className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">
                  Doanh thu · {card.label}
                </CardTitle>
                <CardValue className="mt-2 text-2xl font-semibold text-zinc-50">
                  {formatRevenue(card.value)}
                </CardValue>
              </div>
            </Card>
          );
        })}
      </section>

      <section className={cn(panelClass, "p-5 sm:p-6")}>
        <div className="mb-4 flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-sky-400" />
          <h2 className="text-sm font-semibold text-zinc-200">Đơn theo trạng thái</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {ORDER_FLOW.map((status) => {
            const meta = ORDER_STATUS_META[status];
            const Icon = meta.icon;
            return (
              <button
                key={status}
                type="button"
                onClick={() => router.push(`/admin?tab=orders&status=${status}`)}
                className={cn(
                  "group rounded-xl border px-4 py-4 text-left transition hover:scale-[1.02] hover:bg-white/[0.06]",
                  meta.bg,
                )}
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className={cn("rounded-lg bg-black/20 p-2", meta.tone)}>
                    <Icon className={cn("h-4 w-4", status === "processing" && "animate-spin")} />
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-600 opacity-0 transition group-hover:opacity-100" />
                </div>
                <p className="text-2xl font-semibold tabular-nums text-zinc-100">
                  {stats.ordersByStatus[status]}
                </p>
                <p className="mt-1 text-xs text-zinc-500">{orderStatusLabel(status)}</p>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className={cn(panelClass, "p-5 sm:p-6")}>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-zinc-200">Khách VIP</h2>
            </div>
            {onViewVip ? (
              <button
                type="button"
                onClick={onViewVip}
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                Quản lý VIP
                <ArrowRight className="h-3 w-3" />
              </button>
            ) : null}
          </div>
          <div className="space-y-2">
            {stats.vipBreakdown.map((row) => {
              const TierIcon = tierIcon(row.tier);
              return (
                <div
                  key={row.tier}
                  className="flex items-center gap-3 rounded-xl border border-white/8 bg-black/20 px-3 py-2.5"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-amber-300">
                    <TierIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-zinc-200">{row.label}</p>
                    <p className="text-[11px] text-zinc-500">{row.customerCount} khách</p>
                  </div>
                  <p className="shrink-0 text-sm tabular-nums text-zinc-300">
                    {formatPrice(row.totalLifetimeSpend)}
                  </p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-zinc-500">Ngưỡng hạng cố định trong hệ thống.</p>
        </section>

        <section className={cn(panelClass, "p-5 sm:p-6")}>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-semibold text-zinc-200">Cảnh báo tồn kho</h2>
            </div>
            {onViewProducts ? (
              <button
                type="button"
                onClick={onViewProducts}
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                Sản phẩm
                <ArrowRight className="h-3 w-3" />
              </button>
            ) : null}
          </div>
          {stats.lowStockItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/20 py-10 text-center">
              <Package className="mb-2 h-8 w-8 text-emerald-400/80" />
              <p className="text-sm text-zinc-400">Tồn kho ổn định</p>
              <p className="mt-1 text-xs text-zinc-600">Không có size sắp hết hoặc hết hàng</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {stats.lowStockItems.map((item) => (
                <li
                  key={`${item.productSlug}-${item.size}`}
                  className="flex items-center gap-3 rounded-xl border border-white/8 bg-black/20 px-3 py-2.5"
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      item.level === "out"
                        ? "bg-rose-500/15 text-rose-300"
                        : "bg-amber-500/15 text-amber-300",
                    )}
                  >
                    {item.level === "out" ? (
                      <PackageX className="h-4 w-4" />
                    ) : (
                      <AlertTriangle className="h-4 w-4" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 text-sm text-zinc-300 line-clamp-1">
                    {item.productName}
                    <span className="text-zinc-500"> · {item.size}</span>
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0 rounded-full text-[10px]",
                      item.level === "out"
                        ? "border-rose-500/40 text-rose-200"
                        : "border-amber-500/40 text-amber-200",
                    )}
                  >
                    {item.quantity} sp
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={cn(panelClass, "overflow-hidden")}>
        <div className="flex items-center justify-between border-b border-white/8 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-sky-400" />
            <h2 className="font-heading text-base font-semibold text-zinc-50">5 đơn mới nhất</h2>
          </div>
          {onViewOrders ? (
            <button
              type="button"
              onClick={onViewOrders}
              className="inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-zinc-100"
            >
              Xem tất cả
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
        <div className="overflow-x-auto">
          {stats.latestOrders.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-zinc-500">Chưa có đơn hàng.</p>
          ) : (
            <ul className="divide-y divide-white/8">
              {stats.latestOrders.map((o) => (
                <li
                  key={o.id}
                  className="flex flex-wrap items-center gap-3 px-5 py-3.5 sm:px-6 hover:bg-white/[0.03]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-sky-300">
                    <ShoppingBag className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium tabular-nums text-zinc-100">{o.orderCode}</p>
                    <p className="text-xs text-zinc-500">{o.customerName}</p>
                  </div>
                  <p className="text-sm tabular-nums text-zinc-300">{formatPrice(o.total)}</p>
                  <Badge variant="outline" className={cn("rounded-full", getStatusBadgeClass(o.status))}>
                    {orderStatusLabel(o.status)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
