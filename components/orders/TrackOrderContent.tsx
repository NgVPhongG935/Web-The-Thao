"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  fetchOrdersByPhone,
  fetchOrdersForCurrentUser,
  orderStatusLabel,
} from "@/lib/orders";
import { formatPrice } from "@/lib/format";
import pb, { refreshAuth } from "@/lib/pocketbase";
import { loadCurrentUserProfile } from "@/lib/user-profile";
import { cn } from "@/lib/utils";
import type { Order } from "@/lib/types";

export function TrackOrderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const mineMode = searchParams.get("mine") === "1";
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [phone, setPhone] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        if (mineMode) {
          if (!pb.authStore.isValid) {
            router.replace("/login?next=/track-order?mine=1");
            return;
          }
          await refreshAuth();
          const profile = await loadCurrentUserProfile();
          if (!profile) {
            router.replace("/login?next=/track-order?mine=1");
            return;
          }
          setLoggedIn(true);
          setPhone(profile.phone);
          setLoading(true);
          const data = await fetchOrdersForCurrentUser();
          setOrders(data);
          setSearched(true);
          setLoading(false);
          return;
        }

        setLoggedIn(pb.authStore.isValid);
        const q = searchParams.get("phone");
        if (q && /^0\d{9}$/.test(q)) {
          setPhone(q);
          setLoading(true);
          const data = await fetchOrdersByPhone(q);
          setOrders(data);
          setSearched(true);
          setLoading(false);
        }
      } catch {
        // vẫn hiện màn tra cứu khi PB lỗi
      } finally {
        setReady(true);
      }
    }

    void init();
  }, [mineMode, router, searchParams]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = phone.replace(/\D/g, "");
    if (!/^0\d{9}$/.test(normalized)) return;
    setLoading(true);
    setOrders(await fetchOrdersByPhone(normalized));
    setSearched(true);
    setLoading(false);
  };

  if (!ready) {
    return <p className="text-center text-muted-foreground text-sm py-8">Đang tải...</p>;
  }

  return (
    <div className="max-w-lg mx-auto space-y-8">
      {mineMode ? (
        <div className="surface-card p-6 md:p-8 space-y-2">
          <p className="font-heading font-semibold">Đơn hàng của bạn</p>
          <p className="text-sm text-muted-foreground">
            Chỉ hiển thị đơn gắn với tài khoản đang đăng nhập
            {phone ? ` · SĐT ${phone}` : ""}.
          </p>
          {!phone && (
            <p className="text-sm text-amber-600 dark:text-amber-400">
              Bạn chưa lưu số điện thoại trong hồ sơ.{" "}
              <Link href="/profile" className="underline font-medium">
                Cập nhật thông tin khách hàng
              </Link>{" "}
              để tra cứu đơn chính xác hơn.
            </p>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleSearch}
          className="space-y-4 surface-card p-6"
        >
          <div className="space-y-2">
            <Label htmlFor="track-phone">Số điện thoại đặt hàng</Label>
            <Input
              id="track-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0912345678"
            />
          </div>
          <Button type="submit" className="w-full rounded-sm" disabled={loading}>
            {loading ? "Đang tra cứu..." : "Tra cứu đơn hàng"}
          </Button>
          {loggedIn && (
            <Link
              href="/track-order?mine=1"
              className={cn(buttonVariants({ variant: "outline" }), "w-full rounded-sm")}
            >
              Xem đơn của tài khoản tôi
            </Link>
          )}
        </form>
      )}

      {searched && !loading && orders.length === 0 && (
        <p className="text-center text-muted-foreground text-sm">
          {mineMode
            ? "Bạn chưa có đơn hàng nào với tài khoản này."
            : "Không tìm thấy đơn hàng với số này."}
        </p>
      )}

      <ul className="space-y-4">
        {orders.map((order) => (
          <li key={order.orderCode} className="surface-card surface-card-hover p-5 md:p-6 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium tabular-nums">{order.orderCode}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {new Date(order.createdAt).toLocaleString("vi-VN")}
                </p>
              </div>
              <Badge variant="secondary" className="rounded-sm shrink-0">
                {orderStatusLabel(order.status)}
              </Badge>
            </div>
            <Separator />
            <ul className="text-sm text-muted-foreground space-y-1">
              {order.items.map((item) => (
                <li key={`${item.productId}-${item.size}`}>
                  {item.name} · {item.size} ×{item.quantity}
                </li>
              ))}
            </ul>
            <p className="text-sm font-semibold tabular-nums">
              Tổng: {formatPrice(order.total)}
            </p>
            <p className="text-xs text-muted-foreground">{order.address}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
