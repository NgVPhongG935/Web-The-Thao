"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardTitle, CardValue } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fetchAdminStats, formatRevenue } from "@/lib/admin";
import { orderStatusLabel } from "@/lib/orders";
import { formatPrice } from "@/lib/format";
import type { Order } from "@/lib/types";
import { pbErrorMessage } from "@/lib/pocketbase";
import { cn } from "@/lib/utils";

type DashboardStats = {
  revenue: number;
  productCount: number;
  orderCount: number;
  customerCount: number;
  cancelledOrderCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  latestOrders: Order[];
};

const metricCardClass =
  "relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_18px_60px_rgba(0,0,0,0.22)] backdrop-blur-sm";

const metricAccentClass = [
  "from-emerald-500/18 to-emerald-500/0",
  "from-sky-500/18 to-sky-500/0",
  "from-violet-500/18 to-violet-500/0",
  "from-amber-500/18 to-amber-500/0",
];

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

function DashboardLoadingState() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="h-4 w-24 rounded-full bg-white/8" />
        <div className="h-11 w-64 rounded-2xl bg-white/8" />
        <div className="h-4 w-full max-w-xl rounded-full bg-white/5" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className={cn(metricCardClass, "min-h-36 animate-pulse")} />
        ))}
      </div>

      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6 shadow-[0_18px_60px_rgba(0,0,0,0.22)]">
        <div className="space-y-3">
          <div className="h-4 w-32 rounded-full bg-white/8" />
          <div className="h-10 w-full rounded-2xl bg-white/6" />
          <div className="h-10 w-full rounded-2xl bg-white/6" />
          <div className="h-10 w-full rounded-2xl bg-white/6" />
        </div>
      </div>
    </div>
  );
}

export function AdminDashboard({ onViewOrders }: { onViewOrders?: () => void }) {
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    fetchAdminStats()
      .then(setStats)
      .catch((e) => {
        const msg = pbErrorMessage(e);
        if (msg) toast.error(msg);
      });
  }, []);

  if (!stats) return <DashboardLoadingState />;

  const metrics = [
    {
      label: "Doanh thu",
      helper: "Đơn hoàn tất",
      value: formatRevenue(stats.revenue),
      accent: metricAccentClass[0],
    },
    {
      label: "Đơn đã hủy",
      helper: "Cần theo dõi vận hành",
      value: stats.cancelledOrderCount.toString(),
      accent: metricAccentClass[1],
    },
    {
      label: "Đơn hàng",
      helper: "Tổng đơn đã nhận",
      value: stats.orderCount.toString(),
      accent: metricAccentClass[2],
    },
    {
      label: "Sắp hết hàng",
      helper: "Tồn từ 1 đến 5",
      value: stats.lowStockCount.toString(),
      accent: metricAccentClass[3],
    },
  ];

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(120,119,198,0.18),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] p-6 shadow-[0_22px_80px_rgba(0,0,0,0.26)] md:p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl space-y-3">
            <Badge
              variant="outline"
              className="rounded-full border-white/10 bg-white/[0.04] px-3 text-[11px] font-medium tracking-[0.16em] text-zinc-300"
            >
              Tổng quan admin
            </Badge>
            <div className="space-y-2">
              <h1 className="font-heading text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">
                Tổng quan vận hành
              </h1>
              <p className="max-w-[62ch] text-sm leading-6 text-zinc-400 md:text-base">
                Theo dõi doanh thu, đơn hàng mới nhất và nhịp tăng trưởng cửa hàng
                trong một màn hình gọn, rõ và dễ đọc hơn.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 xl:min-w-[430px]">
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Doanh thu
              </p>
              <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                {formatRevenue(stats.revenue)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Đơn hàng
              </p>
              <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                {stats.orderCount}
              </p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Hết hàng
              </p>
              <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                {stats.outOfStockCount}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.label} className={cn(metricCardClass, "p-0")}>
            <div
              className={cn(
                "pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b opacity-90",
                metric.accent,
              )}
            />
            <div className="relative p-5">
              <CardTitle className="text-xs uppercase tracking-[0.16em] text-zinc-500">
                {metric.label}
              </CardTitle>
              <CardValue className="mt-3 text-3xl text-zinc-50 md:text-[2rem]">
                {metric.value}
              </CardValue>
              <p className="mt-2 text-sm text-zinc-400">{metric.helper}</p>
            </div>
          </Card>
        ))}
      </section>

      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] shadow-[0_22px_80px_rgba(0,0,0,0.22)]">
        <div className="flex flex-col gap-4 border-b border-white/8 px-6 py-5 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
              Đơn hàng gần đây
            </p>
            <div>
              <h2 className="font-heading text-xl font-semibold tracking-tight text-zinc-50">
                5 đơn mới nhất
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Theo dõi nhanh trạng thái xử lý và tổng giá trị đơn hàng gần đây.
              </p>
            </div>
          </div>
          {onViewOrders ? (
            <button
              type="button"
              onClick={onViewOrders}
              className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-zinc-50"
            >
              Xem tất cả đơn
            </button>
          ) : null}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-white/[0.03] text-left text-zinc-500">
              <tr>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Mã đơn
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Khách hàng
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Tổng
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Trạng thái
                </th>
              </tr>
            </thead>
            <tbody>
              {stats.latestOrders.map((o) => (
                <tr
                  key={o.id}
                  className="border-t border-white/8 text-zinc-200 transition-colors hover:bg-white/[0.025]"
                >
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <p className="font-medium tabular-nums text-zinc-100">{o.orderCode}</p>
                      <p className="text-xs text-zinc-500">{o.id.slice(0, 8)}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <p className="font-medium text-zinc-100">{o.customerName}</p>
                      <p className="text-xs text-zinc-500">{o.phone}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4 font-medium tabular-nums text-zinc-100">
                    {formatPrice(o.total)}
                  </td>
                  <td className="px-6 py-4">
                    <Badge
                      variant="outline"
                      className={cn("rounded-full px-2.5 py-1", getStatusBadgeClass(o.status))}
                    >
                      {orderStatusLabel(o.status)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {stats.latestOrders.length === 0 && (
            <div className="px-6 py-14 text-center">
              <div className="mx-auto max-w-md space-y-2">
                <p className="font-heading text-lg font-semibold text-zinc-100">
                  Chưa có đơn hàng gần đây
                </p>
                <p className="text-sm leading-6 text-zinc-400">
                  Khi hệ thống bắt đầu nhận đơn, phần này sẽ hiển thị 5 đơn mới nhất
                  để bạn theo dõi nhanh.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
