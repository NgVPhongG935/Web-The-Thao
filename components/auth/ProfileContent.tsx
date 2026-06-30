"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ProfileOrdersTab } from "@/components/profile/ProfileOrdersTab";
import { ProfileWishlistTab } from "@/components/profile/ProfileWishlistTab";
import { ProfileSupportTab } from "@/components/profile/ProfileSupportTab";
import { ProfilePromoTab } from "@/components/profile/ProfilePromoTab";
import { fetchMyPromos } from "@/lib/promo/client";
import { fetchOrdersForCurrentUser } from "@/lib/orders";
import {
  getUnseenUpdates,
  loadOrderSeen,
  markOrdersSeen,
  saveOrderSeen,
  seedUnseenOrders,
} from "@/lib/order-seen";
import type { OrderStatus } from "@/lib/types";
import { isAdminUser } from "@/lib/admin";
import pb, { pbErrorMessage } from "@/lib/pocketbase";
import {
  loadCurrentUserProfile,
  updateUserProfile,
  type UserProfile,
} from "@/lib/user-profile";
import { formatPrice } from "@/lib/format";
import {
  getNextTier,
  getTierLabel,
  spendUntilNextTier,
  VIP_TIER_LADDER,
} from "@/lib/vip/tiers";
import { fetchCustomerUnreadCount } from "@/lib/support/threads";

import { cn } from "@/lib/utils";

type ProfileTab = "profile" | "orders" | "wishlist" | "support" | "promos";

const TABS: { id: ProfileTab; label: string }[] = [
  { id: "profile", label: "Thông tin" },
  { id: "orders", label: "Đơn hàng" },
  { id: "wishlist", label: "Yêu thích" },
  { id: "promos", label: "Ưu đãi" },
  { id: "support", label: "Hỗ trợ" },
];

function parseTab(value: string | null): ProfileTab {
  if (
    value === "orders" ||
    value === "wishlist" ||
    value === "support" ||
    value === "promos"
  ) {
    return value;
  }
  return "profile";
}

export function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const noAdmin = searchParams.get("error") === "no-admin";
  const tab = parseTab(searchParams.get("tab"));
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [savedLocallyOnly, setSavedLocallyOnly] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [ordersUnseenCount, setOrdersUnseenCount] = useState(0);
  const [supportUnreadCount, setSupportUnreadCount] = useState(0);
  const [promosUnusedCount, setPromosUnusedCount] = useState(0);
  const [unseenPrevious, setUnseenPrevious] = useState<Record<string, OrderStatus>>({});

  useEffect(() => {
    if (!ready || !pb.authStore.isValid || !pb.authStore.record?.id) return;
    const userId = pb.authStore.record.id;
    void fetchOrdersForCurrentUser().then((orders) => {
      let seen = loadOrderSeen(userId);
      seen = seedUnseenOrders(orders, seen);
      saveOrderSeen(userId, seen);
      const updates = getUnseenUpdates(orders, seen);
      setOrdersUnseenCount(updates.length);
      setUnseenPrevious(
        Object.fromEntries(updates.map((u) => [u.order.orderCode, u.previousStatus])),
      );
    });
  }, [ready]);

  useEffect(() => {
    if (!ready || !pb.authStore.isValid) return;
    const refreshSupport = () => void fetchCustomerUnreadCount().then(setSupportUnreadCount);
    refreshSupport();
    window.addEventListener("sportkick:support-changed", refreshSupport);
    return () => window.removeEventListener("sportkick:support-changed", refreshSupport);
  }, [ready]);

  useEffect(() => {
    if (tab !== "support" || !pb.authStore.isValid) return;
    setSupportUnreadCount(0);
  }, [tab]);

  useEffect(() => {
    if (!ready || !pb.authStore.isValid) return;
    void fetchMyPromos().then((list) => {
      setPromosUnusedCount(list.filter((p) => !p.used).length);
    });
  }, [ready, tab]);

  useEffect(() => {
    if (tab !== "promos" || !pb.authStore.isValid) return;
    setPromosUnusedCount(0);
  }, [tab]);

  useEffect(() => {
    if (tab !== "orders" || !pb.authStore.isValid || !pb.authStore.record?.id) return;
    const userId = pb.authStore.record.id;
    void fetchOrdersForCurrentUser().then((orders) => {
      markOrdersSeen(userId, orders);
      setOrdersUnseenCount(0);
      setUnseenPrevious({});
    });
  }, [tab]);

  useEffect(() => {
    async function init() {
      try {
        if (!pb.authStore.isValid) {
          router.replace("/login");
          return;
        }
        const loaded = await loadCurrentUserProfile();
        if (!loaded) {
          router.replace("/login");
          return;
        }
        setProfile(loaded);
        setName(loaded.name);
        setPhone(loaded.phone);
        setAddress(loaded.address);
      } catch {
        // bỏ qua — vẫn hiện form hồ sơ
      } finally {
        setReady(true);
      }
    }
    void init();
  }, [router, noAdmin]);

  const setTab = (next: ProfileTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "profile") {
      params.delete("tab");
    } else {
      params.set("tab", next);
    }
    const qs = params.toString();
    router.replace(qs ? `/profile?${qs}` : "/profile");
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = "Vui lòng nhập họ tên";
    const normalized = phone.replace(/\D/g, "");
    if (!/^0\d{9}$/.test(normalized)) {
      next.phone = "Số điện thoại không hợp lệ (10 số)";
    }
    if (!address.trim()) next.address = "Vui lòng nhập địa chỉ giao hàng";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      const { profile: updated, savedRemote } = await updateUserProfile({
        name,
        phone,
        address,
      });
      setProfile(updated);
      setSavedLocallyOnly(!savedRemote);
      if (savedRemote) {
        toast.success("Đã lưu thông tin khách hàng");
      } else {
        toast.success("Đã lưu trên trình duyệt — checkout vẫn tự điền được");
      }
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) {
        toast.error(msg, { duration: 8000 });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    pb.authStore.clear();
    router.replace("/");
    router.refresh();
  };

  if (!ready) {
    return <p className="text-center text-muted-foreground text-sm py-16">Đang tải...</p>;
  }

  if (!profile) {
    return (
      <div className="max-w-md mx-auto border border-border rounded-sm bg-card p-6 text-center space-y-4">
        <p className="text-sm text-muted-foreground">
          Không tải được hồ sơ. Vui lòng đăng nhập lại.
        </p>
        <Link href="/login" className={cn(buttonVariants(), "rounded-sm w-full")}>
          Đăng nhập
        </Link>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "mx-auto border border-border rounded-sm bg-card p-6 md:p-8 shadow-sm space-y-6",
        tab === "profile" ? "max-w-md" : "max-w-2xl",
      )}
    >
      <div>
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
          Tài khoản
        </p>
        <h1 className="font-heading text-2xl font-semibold">{profile.email}</h1>
        <p className="text-xs text-muted-foreground mt-2">
          Vai trò:{" "}
          <span className="text-foreground">
            {profile.role === "admin" ? "Admin" : "Khách hàng"}
          </span>
        </p>
      </div>

      <div className="flex gap-1 border-b border-border">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              "px-4 py-2.5 text-sm transition-colors -mb-px border-b-2",
              tab === item.id
                ? "border-primary text-foreground font-medium"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
            {item.id === "orders" && ordersUnseenCount > 0 && (
              <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground tabular-nums">
                {ordersUnseenCount}
              </span>
            )}
            {item.id === "support" && supportUnreadCount > 0 && (
              <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground tabular-nums">
                {supportUnreadCount > 9 ? "9+" : supportUnreadCount}
              </span>
            )}
            {item.id === "promos" && promosUnusedCount > 0 && (
              <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground tabular-nums">
                {promosUnusedCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === "profile" && (
        <>
          {profile.role === "admin" ? (
            <p className="text-xs text-muted-foreground rounded-sm border border-border px-4 py-3">
              Tài khoản quản trị không tham gia chương trình VIP khách hàng.
            </p>
          ) : (
            <div className="rounded-sm border border-amber-500/25 bg-amber-500/10 px-4 py-3 space-y-2">
              <p className="text-sm font-medium">
                VIP {getTierLabel(profile.vipTier)}
                {profile.vipPercent > 0 ? ` · giảm ${profile.vipPercent}%` : ""}
              </p>
              <p className="text-xs text-muted-foreground">
                Chi tiêu tích lũy: {formatPrice(profile.lifetimeSpend)}
              </p>
              {(() => {
                const next = getNextTier(profile.vipTier);
                const remaining = spendUntilNextTier(profile.lifetimeSpend, profile.vipTier);
                if (!next || remaining == null) {
                  return (
                    <p className="text-xs text-amber-800 dark:text-amber-200">
                      Bạn đang ở hạng cao nhất — cảm ơn đã đồng hành!
                    </p>
                  );
                }
                const currentThreshold =
                  VIP_TIER_LADDER.find((t) => t.tier === profile.vipTier)?.minSpend ?? 0;
                const progress =
                  next.minSpend > currentThreshold
                    ? Math.min(
                        100,
                        Math.round(
                          ((profile.lifetimeSpend - currentThreshold) /
                            (next.minSpend - currentThreshold)) *
                            100,
                        ),
                      )
                    : 0;
                return (
                  <div className="space-y-1">
                    <div className="h-1.5 rounded-full bg-amber-950/10 dark:bg-black/20 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-amber-600 dark:bg-amber-400"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Còn {formatPrice(remaining)} để lên {next.label} (giảm {next.percent}%)
                    </p>
                  </div>
                );
              })()}
            </div>
          )}

          {noAdmin && (
            <p className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-sm px-3 py-2">
              Tài khoản này chưa có quyền admin. Vào PocketBase → collection{" "}
              <strong>users</strong> → chọn đúng email bạn đang đăng nhập → đặt{" "}
              <strong>role</strong> = <strong>admin</strong>, rồi đăng xuất và đăng nhập lại.
            </p>
          )}

          <Separator />

          {savedLocallyOnly && (
            <p className="text-sm text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-sm px-3 py-2 leading-relaxed">
              SĐT và địa chỉ đang lưu trên trình duyệt. Để đồng bộ lên PocketBase: collection{" "}
              <strong>users</strong> → thêm field <strong>phone</strong>, <strong>address</strong> →
              rule Update: <code className="text-foreground">@request.auth.id = id</code>.
            </p>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
            <div>
              <h2 className="font-heading text-base font-semibold">Thông tin khách hàng</h2>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Lưu số điện thoại và địa chỉ để tự điền khi thanh toán và tra cứu đúng đơn của
                bạn.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-name">Họ và tên</Label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nguyễn Văn A"
                disabled={saving}
                aria-invalid={!!errors.name}
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-phone">Số điện thoại</Label>
              <Input
                id="profile-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0912345678"
                disabled={saving}
                aria-invalid={!!errors.phone}
              />
              {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-address">Địa chỉ giao hàng</Label>
              <Input
                id="profile-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Số nhà, đường, quận, TP..."
                disabled={saving}
                aria-invalid={!!errors.address}
              />
              {errors.address && <p className="text-xs text-destructive">{errors.address}</p>}
            </div>

            <Button type="submit" className="w-full rounded-sm" disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu thông tin"}
            </Button>
          </form>
        </>
      )}

      {ordersUnseenCount > 0 && tab !== "orders" && (
        <p className="text-sm text-sky-400 bg-sky-500/10 border border-sky-500/20 rounded-sm px-3 py-2">
          {ordersUnseenCount} đơn hàng có cập nhật trạng thái
        </p>
      )}

      {tab === "orders" && (
        <ProfileOrdersTab phone={phone} unseenPrevious={unseenPrevious} />
      )}

      {tab === "wishlist" && <ProfileWishlistTab />}

      {tab === "promos" && <ProfilePromoTab />}

      {tab === "support" && <ProfileSupportTab />}

      <div className="flex flex-col gap-2 pt-2">
        <Link
          href="/track-order?mine=1"
          className={cn(buttonVariants({ variant: "outline" }), "rounded-sm w-full")}
        >
          Tra cứu đơn hàng
        </Link>
        {isAdminUser() && (
          <Link href="/admin" className={cn(buttonVariants(), "rounded-sm w-full")}>
            Vào Admin
          </Link>
        )}
        <Button variant="ghost" className="rounded-sm w-full" onClick={handleLogout}>
          Đăng xuất
        </Button>
      </div>
    </div>
  );
}
