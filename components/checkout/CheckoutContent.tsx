"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCartStore } from "@/lib/store/cart";
import { formatPrice } from "@/lib/format";
import { buildVietQrUrl, VIETQR_BANK_LABEL } from "@/lib/vietqr";
import { submitOrder, isInsufficientStockError } from "@/lib/orders";
import { validateOrderStock } from "@/lib/inventory";
import {
  customerPrefillFromProfile,
  loadCurrentUserProfile,
} from "@/lib/user-profile";
import { cn } from "@/lib/utils";

export function CheckoutContent() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const items = useCartStore((s) => s.items);
  const total = useCartStore((s) => s.getTotalPrice());
  const clearCart = useCartStore((s) => s.clearCart);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        const profile = await loadCurrentUserProfile();
        if (cancelled) return;
        if (profile) {
          const prefill = customerPrefillFromProfile(profile);
          setAccountEmail(prefill.email);
          setName(prefill.name);
          setPhone(prefill.phone);
          setAddress(prefill.address);
        }
      } catch {
        // vẫn cho thanh toán khi không load được hồ sơ
      } finally {
        if (!cancelled) setMounted(true);
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Vui lòng nhập họ tên";
    if (!/^0\d{9}$/.test(phone.replace(/\s/g, "")))
      next.phone = "Số điện thoại không hợp lệ (10 số)";
    if (!address.trim()) next.address = "Vui lòng nhập địa chỉ";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handlePaid = async () => {
    setSubmitting(true);
    try {
      const { order, savedRemote, stockApplied, stockError } = await submitOrder({
        customerName: name,
        phone,
        address,
        note,
        items,
        total,
      });
      clearCart();
      setQrOpen(false);
      if (savedRemote) {
        toast.success(`Đặt hàng thành công! Mã: ${order.orderCode}`);
        if (!stockApplied && stockError) {
          toast.warning(
            `Đơn đã lưu nhưng chưa trừ tồn kho: ${stockError}. Thêm POCKETBASE_ADMIN_EMAIL/PASSWORD vào .env.local`,
            { duration: 8000 },
          );
        }
      } else {
        toast.warning(
          `Đơn ${order.orderCode} chỉ lưu trên trình duyệt — chưa lên PocketBase. Admin chưa thấy được.`,
          { duration: 6000 },
        );
      }
      if (accountEmail) {
        router.push("/track-order?mine=1");
      } else {
        router.push(
          `/track-order?phone=${encodeURIComponent(phone.replace(/\D/g, ""))}`,
        );
      }
    } catch (err) {
      if (isInsufficientStockError(err)) {
        toast.error(err.message);
      } else {
        toast.error("Không lưu được đơn hàng, vui lòng thử lại");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const stockCheck = await validateOrderStock(items);
    if (!stockCheck.ok) {
      toast.error(stockCheck.message);
      return;
    }
    setQrOpen(true);
  };

  if (!mounted) return null;

  if (items.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground mb-6">Giỏ hàng trống — chưa thể thanh toán</p>
        <Link href="/" className={cn(buttonVariants(), "rounded-sm")}>
          Về trang chủ
        </Link>
      </div>
    );
  }

  const qrUrl = buildVietQrUrl(total, phone);

  return (
    <>
      <div className="grid lg:grid-cols-5 gap-10">
        <form onSubmit={handleConfirm} className="lg:col-span-3 space-y-5" noValidate>
          <h2 className="font-heading text-lg font-semibold">Thông tin giao hàng</h2>

          {accountEmail && (
            <div className="rounded-sm border border-border bg-card px-4 py-3 text-sm">
              <p className="font-medium">Đang dùng thông tin từ tài khoản đã đăng nhập</p>
              <p className="mt-1 text-muted-foreground">{accountEmail}</p>
              {(!phone || !address) && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Chưa đủ SĐT/địa chỉ?{" "}
                  <Link href="/profile" className="text-foreground underline">
                    Cập nhật trong hồ sơ
                  </Link>
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="checkout-name">Họ và tên</Label>
            <Input
              id="checkout-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nguyễn Văn A"
              aria-invalid={!!errors.name}
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="checkout-phone">Số điện thoại</Label>
            <Input
              id="checkout-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0912345678"
              aria-invalid={!!errors.phone}
            />
            {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="checkout-address">Địa chỉ giao hàng</Label>
            <Input
              id="checkout-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Số nhà, đường, quận, TP..."
              aria-invalid={!!errors.address}
            />
            {errors.address && <p className="text-xs text-destructive">{errors.address}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="checkout-note">Ghi chú (tuỳ chọn)</Label>
            <textarea
              id="checkout-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Giờ giao hàng, lời nhắn..."
              className="flex w-full rounded-sm border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <Button type="submit" className="w-full h-11 rounded-sm">
            Xác nhận đơn hàng
          </Button>
        </form>

        <aside className="lg:col-span-2 border border-border rounded-sm p-6 h-fit bg-card space-y-4">
          <h2 className="font-heading font-semibold">Đơn hàng ({items.length} mặt hàng)</h2>
          <ul className="space-y-3 text-sm max-h-64 overflow-y-auto">
            {items.map((item) => (
              <li key={`${item.productId}-${item.size}`} className="flex justify-between gap-2">
                <span className="line-clamp-2 text-muted-foreground">
                  {item.name} · {item.size} ×{item.quantity}
                </span>
                <span className="shrink-0 tabular-nums font-medium">
                  {formatPrice(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <Separator />
          <div className="flex justify-between font-semibold tabular-nums">
            <span>Tổng thanh toán</span>
            <span>{formatPrice(total)}</span>
          </div>
          <p className="text-xs text-muted-foreground">Phí vận chuyển: miễn phí</p>
        </aside>
      </div>

      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thanh toán VietQR</DialogTitle>
            <DialogDescription>
              Quét mã để chuyển khoản {formatPrice(total)} · {VIETQR_BANK_LABEL}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4">
            <Image
              src={qrUrl}
              alt="Mã QR thanh toán VietQR"
              width={280}
              height={280}
              className="rounded-sm border border-border"
              unoptimized
            />
            <p className="text-xs text-center text-muted-foreground">
              Nội dung: <strong>SPORTKICK {phone.replace(/\D/g, "")}</strong>
            </p>
            <Button
              className="w-full rounded-sm"
              onClick={handlePaid}
              disabled={submitting}
            >
              {submitting ? "Đang xử lý..." : "Đã chuyển khoản"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
