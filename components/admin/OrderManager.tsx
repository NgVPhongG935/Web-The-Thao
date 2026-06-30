"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fetchAllOrders, updateOrderStatus } from "@/lib/admin";
import {
  ORDER_FLOW,
  orderStatusLabel,
  syncLocalOrdersToPocketBase,
  type OrderFlowStatus,
} from "@/lib/orders";
import { useOrdersStore } from "@/lib/store/orders";
import { formatPrice } from "@/lib/format";
import { paymentMethodBadgeClass, paymentMethodLabel } from "@/lib/payment-methods";
import { pbErrorMessage } from "@/lib/pocketbase";
import { PbRulesHint } from "@/components/admin/PbRulesHint";
import { cn } from "@/lib/utils";
import { adminSelectRoundClassName } from "@/lib/admin/select-styles";
import type { Order } from "@/lib/types";

const selectClass = adminSelectRoundClassName;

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

export function OrderManager() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | OrderFlowStatus>("all");
  const [query, setQuery] = useState("");
  const hasUnsynced = useOrdersStore((s) => s.hasUnsynced());

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const s = params.get("status");
    if (s && ORDER_FLOW.includes(s as OrderFlowStatus)) {
      setStatusFilter(s as OrderFlowStatus);
    }
  }, []);

  const load = () =>
    fetchAllOrders()
      .then(({ orders: next, duplicateCount: dupes }) => {
        setOrders(next);
        setDuplicateCount(dupes);
      })
      .catch((e) => {
        const msg = pbErrorMessage(e);
        if (msg) toast.error(msg);
      });

  useEffect(() => {
    load();
  }, []);

  const setStatus = async (id: string, status: OrderFlowStatus) => {
    try {
      await updateOrderStatus(id, status);
      toast.success("Đã cập nhật trạng thái");
      load();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      const { synced, cleared, errors } = await syncLocalOrdersToPocketBase();
      if (synced > 0) {
        toast.success(`Đã đồng bộ ${synced} đơn lên PocketBase`);
        load();
      } else if (cleared > 0 && errors.length === 0) {
        toast.info(`Đã dọn ${cleared} đơn local (đã có trên PocketBase)`);
      } else if (errors.length > 0) {
        toast.error(errors[0], { id: "sync-orders-error" });
      } else {
        toast.info("Không có đơn mới cần đồng bộ");
      }
    } finally {
      setSyncing(false);
    }
  };

  const normalizedQuery = query.trim().toLowerCase();
  const filteredOrders = orders.filter((order) => {
    const matchesStatus = statusFilter === "all" ? true : order.status === statusFilter;
    const matchesQuery =
      normalizedQuery.length === 0
        ? true
        : order.orderCode.toLowerCase().includes(normalizedQuery) ||
          order.phone.toLowerCase().includes(normalizedQuery);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(34,197,94,0.16),transparent_30%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] p-6 shadow-[0_22px_80px_rgba(0,0,0,0.26)] md:p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl space-y-3">
            <Badge
              variant="outline"
              className="rounded-full border-white/10 bg-white/[0.04] px-3 text-[11px] font-medium tracking-[0.16em] text-zinc-300"
            >
              Quản lý đơn hàng
            </Badge>
            <div className="space-y-2">
              <h1 className="font-heading text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">
                Theo dõi đơn đang xử lý
              </h1>
              <p className="max-w-[62ch] text-sm leading-6 text-zinc-400 md:text-base">
                Cập nhật trạng thái, kiểm tra đơn mới nhất và đồng bộ các đơn còn lưu
                trên trình duyệt về PocketBase.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 xl:min-w-[520px]">
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Tổng đơn
              </p>
              <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                {orders.length}
              </p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Đơn local
              </p>
              <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                {hasUnsynced ? "Có" : "Không"}
              </p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Đơn trùng ẩn
              </p>
              <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                {duplicateCount}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <p className="text-sm text-zinc-400">
          Trạng thái được map 1-1 với PocketBase. Đơn checkout thành công lưu thẳng lên
          PB; local chỉ giữ đơn chưa đồng bộ.
        </p>
        {hasUnsynced && (
          <Button
            variant="outline"
            className="rounded-full border-white/10 bg-white/[0.03] hover:bg-white/[0.08]"
            onClick={handleSync}
            disabled={syncing}
          >
            {syncing ? "Đang đồng bộ..." : "Đồng bộ đơn"}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          className={selectClass}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | OrderFlowStatus)}
        >
          <option value="all">Tất cả trạng thái</option>
          {ORDER_FLOW.map((status) => (
            <option key={status} value={status}>
              {orderStatusLabel(status)}
            </option>
          ))}
        </select>
        <input
          className="h-10 min-w-[280px] rounded-full border border-white/10 bg-white/[0.04] px-4 text-sm text-zinc-100 outline-none placeholder:text-zinc-500"
          placeholder="Tìm theo mã đơn hoặc số điện thoại"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {duplicateCount > 0 && (
        <p className="rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          Đã ẩn {duplicateCount} đơn trùng <code className="text-xs">order_code</code>{" "}
          trên PocketBase. Vào PocketBase Admin để xóa bản ghi trùng thủ công nếu cần.
        </p>
      )}

      {orders.length === 0 && <PbRulesHint collection="orders" publicCreate />}

      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] shadow-[0_22px_80px_rgba(0,0,0,0.22)]">
        <div className="flex flex-col gap-2 border-b border-white/8 px-6 py-5">
          <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
            Danh sách đơn hàng
          </p>
          <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="font-heading text-xl font-semibold tracking-tight text-zinc-50">
                Đơn đang có trên hệ thống
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Xem nhanh thông tin khách, tổng tiền và cập nhật trạng thái ngay trong
                bảng.
              </p>
            </div>
            <Badge
              variant="outline"
              className="rounded-full border-white/10 bg-white/[0.04] px-3 py-1 text-zinc-300"
            >
              {orders.length} đơn
            </Badge>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="bg-white/[0.03] text-left text-zinc-500">
              <tr>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Mã đơn
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Khách hàng
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Tổng tiền
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Thanh toán
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Trạng thái
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Cập nhật
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Chi tiết
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((o) => (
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
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <p className="font-medium tabular-nums text-zinc-100">
                        {formatPrice(o.total)}
                      </p>
                      <p className="text-xs text-zinc-500">Giá trị đơn hàng</p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {o.paymentMethod ? (
                      <Badge
                        variant="outline"
                        className={cn(
                          "rounded-full px-3 py-1 text-[11px] font-medium max-w-[160px] truncate",
                          paymentMethodBadgeClass(o.paymentMethod),
                        )}
                        title={paymentMethodLabel(o.paymentMethod)}
                      >
                        {paymentMethodLabel(o.paymentMethod)}
                      </Badge>
                    ) : (
                      <span className="text-xs text-zinc-500">Chưa ghi</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <Badge
                      variant="outline"
                      className={cn("rounded-full px-3 py-1", getStatusBadgeClass(o.status))}
                    >
                      {orderStatusLabel(o.status)}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <select
                      className={selectClass}
                      value={ORDER_FLOW.includes(o.status as OrderFlowStatus) ? o.status : "pending"}
                      onChange={(e) => setStatus(o.id, e.target.value as OrderFlowStatus)}
                    >
                      {ORDER_FLOW.map((s) => (
                        <option key={s} value={s}>
                          {orderStatusLabel(s)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-6 py-4">
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="inline-flex h-10 items-center rounded-full border border-white/10 bg-white/[0.03] px-4 text-sm text-zinc-100 transition-colors hover:bg-white/[0.08]"
                    >
                      Xem chi tiết
                    </Link>
                  </td>
                </tr>
              ))}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center">
                    <div className="mx-auto max-w-md space-y-2">
                      <p className="font-heading text-lg font-semibold text-zinc-100">
                        Không có đơn phù hợp
                      </p>
                      <p className="text-sm leading-6 text-zinc-400">
                        Thử đổi bộ lọc hoặc tìm kiếm bằng mã đơn, số điện thoại.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
