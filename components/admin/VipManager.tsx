"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fetchVipMembers,
  lockVipTier,
  unlockVipTier,
  backfillUserVipFromSpend,
  backfillAllVipMembers,
  type VipMember,
} from "@/lib/admin/vip";
import { formatPrice } from "@/lib/format";
import { pbErrorMessage } from "@/lib/pocketbase";
import { VIP_TIER_LADDER, getTierLabel, type VipTier } from "@/lib/vip/tiers";
import { adminSelectSmClassName } from "@/lib/admin/select-styles";

const tierOptions: VipTier[] = ["none", "member", "silver", "gold", "diamond"];

export function VipManager() {
  const [members, setMembers] = useState<VipMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [draftTier, setDraftTier] = useState<Record<string, VipTier>>({});

  const load = () =>
    fetchVipMembers()
      .then((rows) => {
        setMembers(rows);
        setDraftTier(
          Object.fromEntries(rows.map((m) => [m.id, m.vipLocked ? m.vipTier : m.vipTier])),
        );
      })
      .catch((err) => {
        const msg = pbErrorMessage(err);
        if (msg) toast.error(msg);
      })
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const handleLock = async (member: VipMember) => {
    const tier = draftTier[member.id] ?? member.vipTier;
    setBusyId(member.id);
    try {
      await lockVipTier(member.id, tier);
      toast.success(`Đã khóa hạng ${getTierLabel(tier)} cho ${member.name}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Không cập nhật được hạng VIP");
    } finally {
      setBusyId(null);
    }
  };

  const handleUnlock = async (member: VipMember) => {
    setBusyId(member.id);
    try {
      await unlockVipTier(member.id);
      toast.success(`Đã mở khóa và tính lại hạng cho ${member.name}`);
      await load();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleBackfillAll = async () => {
    setSyncingAll(true);
    try {
      const count = await backfillAllVipMembers();
      toast.success(`Đã đồng bộ ${count} khách VIP từ đơn hoàn tất`);
      await load();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    } finally {
      setSyncingAll(false);
    }
  };

  const handleBackfill = async (member: VipMember) => {
    setBusyId(member.id);
    try {
      const tier = await backfillUserVipFromSpend(member.id);
      toast.success(`Đã tính lại từ đơn hàng → ${getTierLabel(tier)}`);
      await load();
    } catch (err) {
      const msg = pbErrorMessage(err);
      if (msg) toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const tierCounts = VIP_TIER_LADDER.reduce(
    (acc, t) => {
      acc[t.tier] = members.filter((m) => m.vipTier === t.tier).length;
      return acc;
    },
    { member: 0, silver: 0, gold: 0, diamond: 0 } as Record<string, number>,
  );

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(234,179,8,0.14),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] p-6 shadow-[0_22px_80px_rgba(0,0,0,0.26)] md:p-8">
        <Badge
          variant="outline"
          className="rounded-full border-white/10 bg-white/[0.04] px-3 text-[11px] font-medium tracking-[0.16em] text-zinc-300"
        >
          Khách VIP
        </Badge>
        <h1 className="mt-3 font-heading text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">
          Hạng thành viên
        </h1>
        <p className="mt-2 max-w-[62ch] text-sm leading-6 text-zinc-400">
          Chỉ áp dụng cho khách hàng — tài khoản admin không tham gia VIP. Tự động lên hạng theo
          chi tiêu hoặc gán tay + khóa hạng.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {VIP_TIER_LADDER.map((t) => (
            <Badge
              key={t.tier}
              variant="outline"
              className="rounded-full border-amber-500/25 bg-amber-500/10 px-3 py-1 text-amber-100"
            >
              {t.label}: {tierCounts[t.tier] ?? 0} · giảm {t.percent}%
            </Badge>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-full border-white/10"
            disabled={syncingAll || loading}
            onClick={() => void handleBackfillAll()}
          >
            {syncingAll ? "Đang đồng bộ..." : "Đồng bộ tất cả từ đơn"}
          </Button>
        </div>
      </section>

      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] shadow-[0_22px_80px_rgba(0,0,0,0.22)]">
        <div className="border-b border-white/8 px-6 py-5">
          <h2 className="font-heading text-xl font-semibold text-zinc-50">Danh sách khách</h2>
          <p className="mt-1 text-sm text-zinc-400">
            {loading ? "Đang tải..." : `${members.length} tài khoản`}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-white/[0.03] text-left text-zinc-500">
              <tr>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">Khách</th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">Hạng</th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Chi tiêu
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Khóa tay
                </th>
                <th className="px-6 py-4 text-xs font-medium uppercase tracking-[0.12em]">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id} className="border-t border-white/8 text-zinc-200">
                  <td className="px-6 py-4">
                    <p className="font-medium text-zinc-100">{member.name}</p>
                    <p className="text-xs text-zinc-500">{member.email}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-medium">{getTierLabel(member.vipTier)}</p>
                    <p className="text-xs text-zinc-500">Giảm {member.vipPercent}%</p>
                  </td>
                  <td className="px-6 py-4 tabular-nums">{formatPrice(member.lifetimeSpend)}</td>
                  <td className="px-6 py-4">
                    {member.vipLocked ? (
                      <Badge className="rounded-full bg-sky-500/15 text-sky-200">Đã khóa</Badge>
                    ) : (
                      <span className="text-zinc-500">Tự động</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        className={adminSelectSmClassName}
                        value={draftTier[member.id] ?? member.vipTier}
                        onChange={(e) =>
                          setDraftTier((prev) => ({
                            ...prev,
                            [member.id]: e.target.value as VipTier,
                          }))
                        }
                        disabled={busyId === member.id}
                      >
                        {tierOptions.map((tier) => (
                          <option key={tier} value={tier}>
                            {getTierLabel(tier)}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="rounded-full border-white/10"
                        disabled={busyId === member.id}
                        onClick={() => void handleLock(member)}
                      >
                        Gán & khóa
                      </Button>
                      {member.vipLocked && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="rounded-full"
                          disabled={busyId === member.id}
                          onClick={() => void handleUnlock(member)}
                        >
                          Mở khóa
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="rounded-full text-zinc-400"
                        disabled={busyId === member.id}
                        onClick={() => void handleBackfill(member)}
                      >
                        Tính lại
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && members.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-zinc-400">
                    Chưa có khách hàng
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
