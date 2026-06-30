"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { OrderStatusTimeline } from "@/components/admin/OrderStatusTimeline";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { requestApplyOrderStock } from "@/lib/apply-order-stock";
import { fetchOrderDetail, isAdminUser } from "@/lib/admin";
import { orderStatusLabel } from "@/lib/orders";
import { formatPrice } from "@/lib/format";
import { paymentMethodBadgeClass, paymentMethodLabel } from "@/lib/payment-methods";
import { getTierLabel } from "@/lib/vip/tiers";
import pb, { pbErrorMessage, refreshAuth } from "@/lib/pocketbase";
import { cn } from "@/lib/utils";
import type { AdminOrderDetail, Order } from "@/lib/types";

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

function OrderDetailLoadingState() {
  return (
    <div className="space-y-6">
      <div className="h-10 w-40 animate-pulse rounded-full bg-white/8" />
      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-8">
        <div className="space-y-4">
          <div className="h-6 w-48 animate-pulse rounded-full bg-white/8" />
          <div className="h-4 w-full max-w-2xl animate-pulse rounded-full bg-white/6" />
          <div className="grid gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-2xl bg-white/5" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function OrderDetailView({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [applyingStock, setApplyingStock] = useState(false);

  useEffect(() => {
    async function boot() {
      if (!pb.authStore.isValid) {
        router.replace(`/login?next=/admin/orders/${orderId}`);
        return;
      }
      await refreshAuth();
      if (!isAdminUser()) {
        router.replace("/profile?error=no-admin");
        return;
      }
      setReady(true);
      try {
        const detail = await fetchOrderDetail(orderId);
        setOrder(detail);
        setErrorMessage(null);
      } catch (err) {
        const msg = pbErrorMessage(err);
        const fallback =
          "Không tải được chi tiết đơn hàng. Kiểm tra collection `order_status_history` trên PocketBase và bảo đảm admin có quyền đọc collection này.";
        setErrorMessage(msg ?? fallback);
        toast.error(msg ?? fallback);
      }
    }

    void boot();
  }, [orderId, router]);

  if (!ready) return <OrderDetailLoadingState />;

  if (errorMessage) {
    return (
      <div className="space-y-6">
        <Link
          href="/admin?tab=orders"
          className="inline-flex h-10 items-center rounded-full border border-white/10 bg-white/[0.03] px-4 text-sm text-zinc-100 transition-colors hover:bg-white/[0.08]"
        >
          Quay lại admin
        </Link>
        <section className="rounded-[28px] border border-amber-500/20 bg-amber-500/10 p-6 text-amber-100">
          <p className="font-heading text-lg font-semibold">Chưa tải được lịch sử đơn hàng</p>
          <p className="mt-2 text-sm leading-6">{errorMessage}</p>
          <p className="mt-3 text-sm leading-6 text-amber-50/90">
            Nếu bạn chưa tạo collection mới, hãy thêm `order_status_history` với các field:
            `order_id`, `order_code`, `from_status`, `to_status`, `edited_by_user_id`,
            `edited_by_name`, `edited_by_email`, `edited_at`.
          </p>
        </section>
      </div>
    );
  }

  if (!order) return <OrderDetailLoadingState />;

  const handleApplyStock = async () => {
    setApplyingStock(true);
    try {
      const actorRecord = pb.authStore.record as
        | { id?: string; name?: string; email?: string }
        | null;
      const result = await requestApplyOrderStock(order.id, order.items, 1, {
        orderCode: order.orderCode,
        reason: "order_deduct",
        note: "Admin trừ tồn kho thủ công từ chi tiết đơn",
        actor: actorRecord
          ? {
              userId: actorRecord.id,
              name: actorRecord.name || actorRecord.email || "Không rõ nhân viên",
              email: actorRecord.email,
            }
          : undefined,
      });
      if (result.ok && result.changed !== false) {
        toast.success("Đã trừ tồn kho cho đơn này");
        setOrder(await fetchOrderDetail(order.id));
      } else if (result.ok && result.skipped) {
        toast.info("Đơn này đã trừ tồn kho trước đó");
      } else {
        toast.error(result.error ?? "Không trừ được tồn kho — kiểm tra .env.local");
      }
    } finally {
      setApplyingStock(false);
    }
  };

  const handleRestoreStock = async () => {
    setApplyingStock(true);
    try {
      const actorRecord = pb.authStore.record as
        | { id?: string; name?: string; email?: string }
        | null;
      const result = await requestApplyOrderStock(order.id, order.items, -1, {
        orderCode: order.orderCode,
        reason: "order_cancel_restore",
        note: "Admin hoàn kho thủ công từ chi tiết đơn",
        actor: actorRecord
          ? {
              userId: actorRecord.id,
              name: actorRecord.name || actorRecord.email || "Không rõ nhân viên",
              email: actorRecord.email,
            }
          : undefined,
      });
      if (result.ok && result.changed !== false) {
        toast.success("Đã hoàn kho cho đơn này");
        setOrder(await fetchOrderDetail(order.id));
      } else if (result.ok && result.skipped) {
        toast.info("Đơn này đã được hoàn kho trước đó");
      } else {
        toast.error(result.error ?? "Không hoàn được tồn kho — kiểm tra .env.local");
      }
    } finally {
      setApplyingStock(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin?tab=orders"
          className="inline-flex h-10 items-center rounded-full border border-white/10 bg-white/[0.03] px-4 text-sm text-zinc-100 transition-colors hover:bg-white/[0.08]"
        >
          Quay lại admin
        </Link>
        <Badge
          variant="outline"
          className={cn("rounded-full px-3 py-1", getStatusBadgeClass(order.status))}
        >
          {orderStatusLabel(order.status)}
        </Badge>
        <div className="flex flex-wrap gap-2">
          {order.userId && (
            <Link
              href={`/admin?tab=support&userId=${order.userId}`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "rounded-full border-sky-500/30 bg-sky-500/10 text-sky-100",
              )}
            >
              Nhắn khách
            </Link>
          )}
          {order.status !== "cancelled" && (
            <Button
              type="button"
              variant="outline"
              className="rounded-full border-white/10"
              disabled={applyingStock}
              onClick={() => void handleApplyStock()}
            >
              {applyingStock ? "Đang trừ kho..." : "Trừ tồn kho đơn này"}
            </Button>
          )}
          {order.status === "cancelled" && (
            <Button
              type="button"
              variant="outline"
              className="rounded-full border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
              disabled={applyingStock}
              onClick={() => void handleRestoreStock()}
            >
              {applyingStock ? "Đang hoàn kho..." : "Hoàn kho đơn này"}
            </Button>
          )}
        </div>
      </div>

      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(99,102,241,0.16),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] p-6 shadow-[0_22px_80px_rgba(0,0,0,0.26)] md:p-8">
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
              Chi tiết đơn hàng
            </p>
            <h1 className="font-heading text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">
              {order.orderCode}
            </h1>
            <p className="max-w-[62ch] text-sm leading-6 text-zinc-400 md:text-base">
              Xem đầy đủ thông tin khách, sản phẩm trong đơn và lịch sử chỉnh trạng thái
              của nhân viên.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-4">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Khách hàng
              </p>
              <p className="mt-2 font-medium text-zinc-100">{order.customerName}</p>
              <p className="text-sm text-zinc-400">{order.phone}</p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-4">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Tổng tiền
              </p>
              {order.subtotal != null && order.subtotal !== order.total && (
                <p className="mt-2 text-sm text-zinc-400 tabular-nums">
                  Tạm tính {formatPrice(order.subtotal)}
                </p>
              )}
              {order.vipDiscountAmount != null && order.vipDiscountAmount > 0 && (
                <p className="mt-1 text-sm text-amber-300 tabular-nums">
                  Giảm VIP {getTierLabel(order.vipTierApplied ?? "none")} (
                  {order.vipDiscountPercent}%): -{formatPrice(order.vipDiscountAmount)}
                </p>
              )}
              {order.promoDiscountAmount != null && order.promoDiscountAmount > 0 && (
                <p className="mt-1 text-sm text-primary tabular-nums">
                  Mã {order.promoCode} ({order.promoDiscountPercent}%): -
                  {formatPrice(order.promoDiscountAmount)}
                </p>
              )}
              <p className="mt-2 font-heading text-2xl font-semibold tabular-nums text-zinc-100">
                {formatPrice(order.total)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-4">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Thanh toán
              </p>
              {order.paymentMethod ? (
                <Badge
                  variant="outline"
                  className={cn(
                    "mt-2 rounded-full px-3 py-1",
                    paymentMethodBadgeClass(order.paymentMethod),
                  )}
                >
                  {paymentMethodLabel(order.paymentMethod)}
                </Badge>
              ) : (
                <p className="mt-2 text-sm text-zinc-500">Chưa ghi (đơn cũ)</p>
              )}
            </div>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-4">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Thời gian tạo
              </p>
              <p className="mt-2 font-medium text-zinc-100">
                {new Date(order.createdAt).toLocaleString("vi-VN")}
              </p>
            </div>
            <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-4">
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                Trạng thái tồn kho
              </p>
              <p className="mt-2 font-medium text-zinc-100">
                {order.stockDeducted ? "Đã trừ tồn kho" : "Chưa trừ / đã hoàn kho"}
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5">
              <h2 className="font-heading text-xl font-semibold text-zinc-50">
                Sản phẩm trong đơn
              </h2>
              <div className="mt-4 space-y-3">
                {order.items.map((item) => (
                  <div
                    key={`${item.productId}-${item.size}`}
                    className="flex items-start justify-between gap-4 rounded-2xl border border-white/8 bg-black/20 px-4 py-4"
                  >
                    <div className="space-y-1">
                      <p className="font-medium text-zinc-100">{item.name}</p>
                      <p className="text-sm text-zinc-400">
                        Size {item.size} · SL {item.quantity}
                      </p>
                    </div>
                    <p className="font-medium tabular-nums text-zinc-100">
                      {formatPrice(item.price * item.quantity)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[24px] border border-white/10 bg-white/[0.03] p-5">
              <h2 className="font-heading text-xl font-semibold text-zinc-50">
                Thông tin giao hàng
              </h2>
              <div className="mt-4 space-y-4 text-sm text-zinc-300">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                    Địa chỉ
                  </p>
                  <p className="mt-2 leading-6 text-zinc-200">{order.address}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                    Ghi chú
                  </p>
                  <p className="mt-2 leading-6 text-zinc-200">
                    {order.note?.trim() || "Không có ghi chú"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] shadow-[0_22px_80px_rgba(0,0,0,0.22)]">
        <div className="border-b border-white/8 px-6 py-5">
          <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
            Lịch sử trạng thái
          </p>
          <h2 className="mt-2 font-heading text-xl font-semibold tracking-tight text-zinc-50">
            Nhân viên đã chỉnh sửa đơn hàng
          </h2>
        </div>

        <div className="p-6">
          <OrderStatusTimeline history={order.statusHistory} />
        </div>
      </section>

      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] shadow-[0_22px_80px_rgba(0,0,0,0.22)]">
        <div className="border-b border-white/8 px-6 py-5">
          <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
            Biến động kho
          </p>
          <h2 className="mt-2 font-heading text-xl font-semibold tracking-tight text-zinc-50">
            Lịch sử kho của đơn này
          </h2>
        </div>
        <div className="p-6">
          {!order.inventoryHistory || order.inventoryHistory.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-dashed border-white/10 px-4 py-4 text-sm text-zinc-500">
              <p>Chưa có lịch sử kho hoặc collection `inventory_history` chưa được tạo.</p>
              <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-amber-100">
                <p className="font-medium">Field nên tạo trong PocketBase</p>
                <p className="mt-2 text-xs leading-6 text-amber-50/90">
                  `product_id` Text, `product_slug` Text, `product_name` Text, `order_id`
                  Text, `order_code` Text, `size` Text, `quantity` Number, `direction`
                  Select(`in`,`out`), `reason`
                  Select(`order_deduct`,`order_cancel_restore`,`admin_manual_adjust`,`stock_import`,`stock_export`),
                  `stock_before` Number, `stock_after` Number, `actor_user_id` Text,
                  `actor_name` Text, `actor_email` Text, `note` Text.
                </p>
                <p className="mt-2 text-xs leading-6 text-amber-50/90">
                  Rules khuyên dùng: `List/View/Create = @request.auth.role = &quot;admin&quot;` và
                  `Update/Delete` để trống nếu muốn log không bị sửa/xóa.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {order.inventoryHistory.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-white/8 bg-black/20 px-4 py-4"
                >
                  <div className="space-y-1">
                    <p className="font-medium text-zinc-100">
                      {entry.productName || entry.productSlug} · Size {entry.size}
                    </p>
                    <p className="text-sm text-zinc-400">
                      {entry.direction === "in" ? "Hoàn kho" : "Trừ kho"} {entry.quantity} ·{" "}
                      {entry.stockBefore} → {entry.stockAfter}
                    </p>
                  </div>
                  <div className="space-y-1 text-right text-xs text-zinc-500">
                    <p>{entry.reason.replaceAll("_", " ")}</p>
                    <p>{new Date(entry.createdAt).toLocaleString("vi-VN")}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
