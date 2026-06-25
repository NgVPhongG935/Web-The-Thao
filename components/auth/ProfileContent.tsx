"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { isAdminUser } from "@/lib/admin";
import pb, { pbErrorMessage } from "@/lib/pocketbase";
import {
  loadCurrentUserProfile,
  updateUserProfile,
  type UserProfile,
} from "@/lib/user-profile";
import { cn } from "@/lib/utils";

export function ProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const noAdmin = searchParams.get("error") === "no-admin";
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [savedLocallyOnly, setSavedLocallyOnly] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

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
    <div className="max-w-md mx-auto border border-border rounded-sm bg-card p-6 md:p-8 shadow-sm space-y-6">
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

      <div className="flex flex-col gap-2">
        <Link
          href="/track-order?mine=1"
          className={cn(buttonVariants({ variant: "outline" }), "rounded-sm w-full")}
        >
          Giỏ hàng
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
