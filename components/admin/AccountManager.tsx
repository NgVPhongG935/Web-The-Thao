"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Shield, Trash2, User, Users } from "lucide-react";
import { toast } from "sonner";
import pb from "@/lib/pocketbase";
import {
  createAccount,
  deleteAccount,
  fetchAllAccounts,
  updateAccount,
  type AccountRole,
  type PbAccount,
  type SaveAccountInput,
} from "@/lib/admin";
import { pbErrorMessage } from "@/lib/pocketbase";
import { PbRulesHint } from "@/components/admin/PbRulesHint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type FilterId = "all" | "staff" | "customers";

const emptyForm: SaveAccountInput = {
  name: "",
  email: "",
  role: "admin",
  phone: "",
  address: "",
  password: "",
  passwordConfirm: "",
};

const selectClass = cn(
  "h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-zinc-100 [color-scheme:dark]",
  "focus:outline-none focus:ring-1 focus:ring-white/20",
);

function roleLabel(role: AccountRole) {
  return role === "admin" ? "Nhân viên" : "Khách hàng";
}

function roleBadgeClass(role: AccountRole) {
  return role === "admin"
    ? "border-violet-500/30 bg-violet-500/10 text-violet-200"
    : "border-white/10 bg-white/[0.06] text-zinc-300";
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function formatPhone(phone: string) {
  if (!phone) return "—";
  if (phone.length === 10) {
    return `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`;
  }
  return phone;
}

export function AccountManager() {
  const [accounts, setAccounts] = useState<PbAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterId>("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PbAccount | null>(null);
  const [form, setForm] = useState<SaveAccountInput>(emptyForm);
  const [saving, setSaving] = useState(false);

  const currentUserId = pb.authStore.record?.id as string | undefined;

  const load = useCallback(() => {
    setLoading(true);
    return fetchAllAccounts()
      .then(setAccounts)
      .catch((e) => {
        const msg = pbErrorMessage(e);
        if (msg) toast.error(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const staffCount = useMemo(
    () => accounts.filter((a) => a.role === "admin").length,
    [accounts],
  );
  const customerCount = accounts.length - staffCount;

  const filtered = useMemo(() => {
    if (filter === "staff") return accounts.filter((a) => a.role === "admin");
    if (filter === "customers") return accounts.filter((a) => a.role !== "admin");
    return accounts;
  }, [accounts, filter]);

  const openCreateStaff = () => {
    setEditing(null);
    setForm({ ...emptyForm, role: "admin" });
    setOpen(true);
  };

  const openEdit = (account: PbAccount) => {
    setEditing(account);
    setForm({
      name: account.name === "—" ? "" : account.name,
      email: account.email,
      role: account.role,
      phone: account.phone,
      address: account.address,
      password: "",
      passwordConfirm: "",
    });
    setOpen(true);
  };

  const validateForm = () => {
    if (!form.name.trim()) {
      toast.error("Vui lòng nhập họ tên");
      return false;
    }
    if (!editing) {
      if (!form.email.trim() || !isValidEmail(form.email)) {
        toast.error("Email không hợp lệ");
        return false;
      }
      if (!form.password || form.password.length < 8) {
        toast.error("Mật khẩu tối thiểu 8 ký tự");
        return false;
      }
      if (form.password !== form.passwordConfirm) {
        toast.error("Mật khẩu xác nhận không khớp");
        return false;
      }
    } else if (form.password) {
      if (form.password.length < 8) {
        toast.error("Mật khẩu mới tối thiểu 8 ký tự");
        return false;
      }
      if (form.password !== form.passwordConfirm) {
        toast.error("Mật khẩu xác nhận không khớp");
        return false;
      }
    }
    return true;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    try {
      if (editing) {
        await updateAccount(editing.id, form);
        toast.success("Đã cập nhật tài khoản");
      } else {
        await createAccount(form);
        toast.success("Đã tạo tài khoản nhân viên");
      }
      setOpen(false);
      await load();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (account: PbAccount) => {
    if (account.id === currentUserId) {
      toast.error("Không thể xóa tài khoản đang đăng nhập");
      return;
    }
    const label = account.name !== "—" ? account.name : account.email;
    if (!window.confirm(`Xóa tài khoản "${label}"? Hành động không hoàn tác.`)) {
      return;
    }
    try {
      await deleteAccount(account.id);
      toast.success("Đã xóa tài khoản");
      await load();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    }
  };

  const filters: { id: FilterId; label: string; count: number }[] = [
    { id: "all", label: "Tất cả", count: accounts.length },
    { id: "staff", label: "Nhân viên", count: staffCount },
    { id: "customers", label: "Khách hàng", count: customerCount },
  ];

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(139,92,246,0.18),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] p-6 shadow-[0_22px_80px_rgba(0,0,0,0.26)] md:p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl space-y-3">
            <Badge
              variant="outline"
              className="rounded-full border-white/10 bg-white/[0.04] px-3 text-[11px] font-medium tracking-[0.16em] text-zinc-300"
            >
              Quản lý tài khoản
            </Badge>
            <div className="space-y-2">
              <h1 className="font-heading text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">
                Tài khoản & nhân viên
              </h1>
              <p className="max-w-[62ch] text-sm leading-6 text-zinc-400 md:text-base">
                Quản lý khách hàng đã đăng ký, thêm nhân viên admin và chỉnh sửa quyền
                truy cập cửa hàng.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="grid gap-3 sm:grid-cols-3 xl:min-w-[360px]">
              <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
                <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                  Tổng tài khoản
                </p>
                <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                  {accounts.length}
                </p>
              </div>
              <div className="rounded-2xl border border-violet-500/20 bg-violet-500/8 px-4 py-3">
                <p className="text-[11px] uppercase tracking-[0.16em] text-violet-300/80">
                  Nhân viên
                </p>
                <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-violet-100">
                  {staffCount}
                </p>
              </div>
              <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
                <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
                  Khách hàng
                </p>
                <p className="mt-2 font-heading text-xl font-semibold tabular-nums text-zinc-100">
                  {customerCount}
                </p>
              </div>
            </div>
            <Button
              type="button"
              onClick={openCreateStaff}
              className="h-11 shrink-0 rounded-full px-5"
            >
              <Plus className="mr-2 h-4 w-4" />
              Thêm nhân viên
            </Button>
          </div>
        </div>
      </section>

      {accounts.length === 0 && !loading && (
        <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] p-6 shadow-[0_18px_60px_rgba(0,0,0,0.22)]">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-heading text-xl font-semibold tracking-tight text-zinc-50">
              Chưa có tài khoản trên PocketBase
            </h2>
            <p className="text-sm leading-6 text-zinc-400">
              Cấu hình API Rules cho collection{" "}
              <code className="rounded bg-white/[0.06] px-1.5 py-0.5 text-zinc-200">users</code>{" "}
              và thêm field{" "}
              <code className="rounded bg-white/[0.06] px-1.5 py-0.5 text-zinc-200">role</code>{" "}
              (Text) để phân quyền admin / khách hàng.
            </p>
          </div>
          <div className="mt-5">
            <PbRulesHint collection="users" />
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] shadow-[0_22px_80px_rgba(0,0,0,0.22)]">
        <div className="flex flex-col gap-4 border-b border-white/8 px-6 py-5 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
              Danh sách tài khoản
            </p>
            <h2 className="font-heading text-xl font-semibold tracking-tight text-zinc-50">
              {filter === "staff"
                ? "Nhân viên cửa hàng"
                : filter === "customers"
                  ? "Khách hàng đã đăng ký"
                  : "Tất cả tài khoản"}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  filter === item.id
                    ? "border-white/20 bg-white/[0.08] text-zinc-50"
                    : "border-white/10 bg-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200",
                )}
              >
                {item.id === "staff" ? (
                  <Shield className="h-3.5 w-3.5" />
                ) : item.id === "customers" ? (
                  <User className="h-3.5 w-3.5" />
                ) : (
                  <Users className="h-3.5 w-3.5" />
                )}
                {item.label}
                <span className="tabular-nums text-zinc-500">{item.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-white/[0.03] text-left text-zinc-500">
              <tr>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Họ tên
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Email
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Vai trò
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Liên hệ
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Ngày tạo
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i} className="border-t border-white/8">
                    <td colSpan={6} className="px-6 py-5">
                      <div className="h-10 animate-pulse rounded-xl bg-white/[0.06]" />
                    </td>
                  </tr>
                ))
              ) : (
                filtered.map((account) => (
                  <tr
                    key={account.id}
                    className="border-t border-white/8 text-zinc-200 transition-colors hover:bg-white/[0.025]"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={cn(
                            "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border",
                            account.role === "admin"
                              ? "border-violet-500/25 bg-violet-500/10 text-violet-200"
                              : "border-white/10 bg-white/[0.04] text-zinc-400",
                          )}
                        >
                          {account.role === "admin" ? (
                            <Shield className="h-4 w-4" />
                          ) : (
                            <User className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-zinc-100">{account.name}</p>
                          {account.id === currentUserId && (
                            <p className="text-xs text-emerald-300/90">Đang đăng nhập</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-zinc-400">{account.email || "—"}</td>
                    <td className="px-6 py-4">
                      <Badge
                        variant="outline"
                        className={cn("rounded-full px-2.5 py-1", roleBadgeClass(account.role))}
                      >
                        {roleLabel(account.role)}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-zinc-300">{formatPhone(account.phone)}</p>
                      {account.address ? (
                        <p className="mt-0.5 max-w-[200px] truncate text-xs text-zinc-500">
                          {account.address}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-zinc-500">
                      {new Date(account.created).toLocaleString("vi-VN")}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="rounded-full hover:bg-white/[0.08]"
                          onClick={() => openEdit(account)}
                          aria-label={`Sửa ${account.name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          className="rounded-full text-rose-300 hover:bg-rose-500/10 hover:text-rose-200"
                          onClick={() => void handleDelete(account)}
                          disabled={account.id === currentUserId}
                          aria-label={`Xóa ${account.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center">
                    <p className="font-heading text-lg font-semibold text-zinc-100">
                      Không có tài khoản trong mục này
                    </p>
                    <p className="mt-2 text-sm text-zinc-400">
                      Thử đổi bộ lọc hoặc thêm nhân viên mới.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[min(90vh,720px)] flex-col overflow-hidden border-white/10 bg-zinc-950/95 p-0 text-zinc-100 shadow-[0_22px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:max-w-lg">
          <DialogHeader className="shrink-0 border-b border-white/10 px-6 pb-4 pt-6">
            <DialogTitle className="font-heading text-2xl tracking-tight">
              {editing ? "Sửa tài khoản" : "Thêm nhân viên"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="space-y-2">
                <Label className="text-zinc-300">Họ tên</Label>
                <Input
                  className="border-white/10 bg-white/[0.03]"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-300">Email</Label>
                <Input
                  className="border-white/10 bg-white/[0.03]"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  disabled={!!editing}
                  required={!editing}
                />
                {editing && (
                  <p className="text-xs text-zinc-500">Email không thể đổi sau khi tạo.</p>
                )}
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-300">Vai trò</Label>
                <select
                  className={selectClass}
                  value={form.role}
                  onChange={(e) =>
                    setForm({ ...form, role: e.target.value as AccountRole })
                  }
                >
                  <option value="admin">Nhân viên (admin)</option>
                  <option value="user">Khách hàng</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-zinc-300">Số điện thoại</Label>
                  <Input
                    className="border-white/10 bg-white/[0.03]"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="0901234567"
                  />
                </div>
                <div className="space-y-2 col-span-2">
                  <Label className="text-zinc-300">Địa chỉ</Label>
                  <Input
                    className="border-white/10 bg-white/[0.03]"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-300">
                  {editing ? "Mật khẩu mới (để trống nếu không đổi)" : "Mật khẩu"}
                </Label>
                <Input
                  className="border-white/10 bg-white/[0.03]"
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required={!editing}
                  minLength={8}
                  placeholder="Tối thiểu 8 ký tự"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-300">Xác nhận mật khẩu</Label>
                <Input
                  className="border-white/10 bg-white/[0.03]"
                  type="password"
                  value={form.passwordConfirm}
                  onChange={(e) => setForm({ ...form, passwordConfirm: e.target.value })}
                  required={!editing || !!form.password}
                />
              </div>
            </div>
            <div className="flex shrink-0 gap-3 border-t border-white/10 px-6 py-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1 rounded-full border-white/10"
                onClick={() => setOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" className="flex-1 rounded-full" disabled={saving}>
                {saving ? "Đang lưu..." : editing ? "Cập nhật" : "Tạo tài khoản"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
