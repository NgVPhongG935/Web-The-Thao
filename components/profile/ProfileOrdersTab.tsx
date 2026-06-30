"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { fetchOrdersForCurrentUser, orderStatusLabel } from "@/lib/orders";
import { reorderOrderItems } from "@/lib/reorder";
import { formatPrice } from "@/lib/format";
import { pbErrorMessage } from "@/lib/pocketbase";
import { useCartStore } from "@/lib/store/cart";
import type { Order, OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

function statusBadgeClass(status: Order["status"]) {
  switch (status) {
    case "completed":
    case "delivered":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-200";
    case "processing":
    case "shipping":
      return "border-sky-500/30 bg-sky-500/10 text-sky-200";
    case "cancelled":
      return "border-rose-500/30 bg-rose-500/10 text-rose-200";
    default:
      return "border-border bg-muted text-foreground";
  }
}

export function ProfileOrdersTab({
  phone,
  unseenPrevious = {},
}: {
  phone: string;
  unseenPrevious?: Record<string, OrderStatus>;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Order | null>(null);
  const [reordering, setReordering] = useState(false);
  const openCart = useCartStore((s) => s.openCart);

  useEffect(() => {
    setLoading(true);
    fetchOrdersForCurrentUser()
      .then(setOrders)
      .catch(() => toast.error("Không tải được đơn hàng"))
      .finally(() => setLoading(false));
  }, []);

  const handleReorder = async (order: Order) => {
    setReordering(true);
    try {
      const { added, skipped } = await reorderOrderItems(order);
      if (added > 0) {
        toast.success(`Đã thêm ${added} sản phẩm vào giỏ`);
        openCart();
      }
      if (skipped.length > 0) {
        toast.message("Một số sản phẩm bỏ qua", {
          description: skipped.slice(0, 3).join(" · "),
        });
      }
      if (added === 0 && skipped.length === 0) {
        toast.error("Không có sản phẩm để mua lại");
      }
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Mua lại thất bại");
    } finally {
      setReordering(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground py-8 text-center">Đang tải đơn hàng...</p>;
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-sm border border-dashed border-border px-4 py-10 text-center space-y-2">
        <p className="text-sm text-muted-foreground">Bạn chưa có đơn hàng nào.</p>
        {!phone && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            Lưu số điện thoại trong tab Thông tin để tra cứu đơn chính xác hơn.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {orders.map((order) => {
          const prevStatus = unseenPrevious[order.orderCode];
          const hasUpdate = prevStatus != null && prevStatus !== order.status;
          return (
          <li key={order.orderCode}>
            <button
              type="button"
              onClick={() => setSelected(order)}
              className={cn(
                "w-full text-left surface-card surface-card-hover p-4 space-y-2 transition",
                selected?.orderCode === order.orderCode && "ring-1 ring-primary/40",
                hasUpdate && "ring-1 ring-sky-500/40 border-sky-500/30",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium tabular-nums">{order.orderCode}</p>
                    {hasUpdate && (
                      <Badge variant="outline" className="rounded-sm text-[10px] border-sky-500/40 text-sky-300">
                        Cập nhật
                      </Badge>
                    )}
                  </div>
                  {hasUpdate && (
                    <p className="text-[11px] text-sky-400 mt-0.5">
                      {orderStatusLabel(prevStatus)} → {orderStatusLabel(order.status)}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {new Date(order.createdAt).toLocaleString("vi-VN")}
                  </p>
                </div>
                <Badge variant="outline" className={cn("rounded-sm shrink-0", statusBadgeClass(order.status))}>
                  {orderStatusLabel(order.status)}
                </Badge>
              </div>
              <p className="text-sm price-display">{formatPrice(order.total)}</p>
              <p className="text-xs text-muted-foreground line-clamp-1">
                {order.items.map((i) => i.name).join(" · ")}
              </p>
            </button>
          </li>
          );
        })}
      </ul>

      {selected && (
        <div className="surface-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-heading font-semibold tabular-nums">{selected.orderCode}</h3>
              <p className="text-xs text-muted-foreground mt-1">
                {new Date(selected.createdAt).toLocaleString("vi-VN")}
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(null)}>
              Đóng
            </Button>
          </div>
          <Separator />
          <ul className="text-sm space-y-2">
            {selected.items.map((item) => (
              <li key={`${item.productId}-${item.size}`} className="flex justify-between gap-2">
                <span className="text-muted-foreground">
                  {item.name} · {item.size} ×{item.quantity}
                </span>
                <span className="tabular-nums shrink-0">{formatPrice(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          {selected.vipDiscountAmount != null && selected.vipDiscountAmount > 0 && (
            <p className="text-xs text-emerald-400">
              Giảm VIP: -{formatPrice(selected.vipDiscountAmount)}
            </p>
          )}
          <p className="text-sm font-semibold price-display">Tổng: {formatPrice(selected.total)}</p>
          <p className="text-xs text-muted-foreground">{selected.address}</p>
          {selected.note && (
            <p className="text-xs text-muted-foreground">Ghi chú: {selected.note}</p>
          )}
          <Button
            type="button"
            className="w-full rounded-sm"
            disabled={reordering}
            onClick={() => void handleReorder(selected)}
          >
            {reordering ? "Đang thêm..." : "Mua lại"}
          </Button>
        </div>
      )}
    </div>
  );
}
