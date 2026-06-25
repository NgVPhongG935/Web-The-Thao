"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { fetchAllInventoryHistory } from "@/lib/admin";
import { pbErrorMessage } from "@/lib/pocketbase";
import type { InventoryHistoryItem, InventoryHistoryReason } from "@/lib/types";

const reasonLabel: Record<InventoryHistoryReason, string> = {
  order_deduct: "Trừ kho do đơn hàng",
  order_cancel_restore: "Hoàn kho do hủy đơn",
  admin_manual_adjust: "Điều chỉnh thủ công",
  stock_import: "Nhập kho",
  stock_export: "Xuất kho",
};

function reasonBadgeClass(reason: InventoryHistoryReason) {
  switch (reason) {
    case "stock_import":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-200";
    case "stock_export":
      return "border-amber-500/30 bg-amber-500/10 text-amber-200";
    case "order_cancel_restore":
      return "border-sky-500/30 bg-sky-500/10 text-sky-200";
    case "order_deduct":
      return "border-violet-500/30 bg-violet-500/10 text-violet-200";
    default:
      return "border-white/10 bg-white/[0.06] text-zinc-200";
  }
}

export function InventoryHistoryManager() {
  const [history, setHistory] = useState<InventoryHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [reasonFilter, setReasonFilter] = useState<"all" | InventoryHistoryReason>("all");

  useEffect(() => {
    fetchAllInventoryHistory()
      .then(setHistory)
      .catch((err) => {
        const msg = pbErrorMessage(err);
        if (msg) toast.error(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return history.filter((entry) => {
      const matchesReason = reasonFilter === "all" ? true : entry.reason === reasonFilter;
      const matchesQuery =
        normalized.length === 0
          ? true
          : entry.productName.toLowerCase().includes(normalized) ||
            entry.productSlug.toLowerCase().includes(normalized) ||
            (entry.orderCode ?? "").toLowerCase().includes(normalized);
      return matchesReason && matchesQuery;
    });
  }, [history, query, reasonFilter]);

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.16),transparent_30%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] p-6 shadow-[0_22px_80px_rgba(0,0,0,0.26)] md:p-8">
        <div className="space-y-3">
          <Badge
            variant="outline"
            className="rounded-full border-white/10 bg-white/[0.04] px-3 text-[11px] font-medium tracking-[0.16em] text-zinc-300"
          >
            Lịch sử kho
          </Badge>
          <div className="space-y-2">
            <h1 className="font-heading text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">
              Theo dõi nhập xuất tồn
            </h1>
            <p className="max-w-[62ch] text-sm leading-6 text-zinc-400 md:text-base">
              Xem tất cả lần nhập kho, xuất kho, hoàn kho do hủy đơn và các lần chỉnh tay ở
              cùng một nơi.
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <select
          className="h-10 rounded-full border border-white/10 bg-white/[0.04] px-3 text-sm text-zinc-100 [color-scheme:dark]"
          value={reasonFilter}
          onChange={(e) => setReasonFilter(e.target.value as "all" | InventoryHistoryReason)}
        >
          <option value="all" className="bg-zinc-950 text-zinc-100">
            Tất cả biến động
          </option>
          {Object.entries(reasonLabel).map(([value, label]) => (
            <option key={value} value={value} className="bg-zinc-950 text-zinc-100">
              {label}
            </option>
          ))}
        </select>
        <input
          className="h-10 min-w-[320px] rounded-full border border-white/10 bg-white/[0.04] px-4 text-sm text-zinc-100 outline-none placeholder:text-zinc-500"
          placeholder="Tìm theo tên sản phẩm, slug hoặc mã đơn"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] shadow-[0_22px_80px_rgba(0,0,0,0.22)]">
        <div className="border-b border-white/8 px-6 py-5">
          <h2 className="font-heading text-xl font-semibold tracking-tight text-zinc-50">
            Nhật ký biến động kho
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            {loading ? "Đang tải..." : `${filtered.length} bản ghi`}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="bg-white/[0.03] text-left text-zinc-500">
              <tr>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Sản phẩm
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Biến động
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Tồn kho
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Liên kết đơn
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Ghi chú
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Thời gian
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry) => (
                <tr
                  key={entry.id}
                  className="border-t border-white/8 text-zinc-200 transition-colors hover:bg-white/[0.025]"
                >
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <p className="font-medium text-zinc-100">{entry.productName}</p>
                      <p className="text-xs text-zinc-500">
                        {entry.productSlug} · Size {entry.size}
                      </p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="space-y-2">
                      <Badge
                        variant="outline"
                        className={`rounded-full px-3 py-1 ${reasonBadgeClass(entry.reason)}`}
                      >
                        {reasonLabel[entry.reason]}
                      </Badge>
                      <p className="text-xs text-zinc-400">
                        {entry.direction === "in" ? "+" : "-"}
                        {entry.quantity}
                      </p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-medium tabular-nums text-zinc-100">
                      {entry.stockBefore} → {entry.stockAfter}
                    </p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-medium text-zinc-100">{entry.orderCode ?? "—"}</p>
                    <p className="text-xs text-zinc-500">{entry.orderId ?? "Không gắn đơn"}</p>
                  </td>
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <p className="text-zinc-200">{entry.note?.trim() || "Không có ghi chú"}</p>
                      <p className="text-xs text-zinc-500">
                        {entry.actorName || "Không rõ nhân viên"}
                      </p>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-xs text-zinc-500">
                    {new Date(entry.createdAt).toLocaleString("vi-VN")}
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <div className="mx-auto max-w-md space-y-2">
                      <p className="font-heading text-lg font-semibold text-zinc-100">
                        Chưa có lịch sử kho
                      </p>
                      <p className="text-sm leading-6 text-zinc-400">
                        Hãy tạo collection `inventory_history` và thực hiện nhập kho / hủy đơn /
                        điều chỉnh kho để dữ liệu xuất hiện tại đây.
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
