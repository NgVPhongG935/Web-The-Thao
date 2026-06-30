"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Gift, Loader2, Mail, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { PbRulesHint } from "@/components/admin/PbRulesHint";
import {
  deleteNewsletterSubscriber,
  fetchNewsletterSubscribers,
  sendSubscriberDiscount,
  type NewsletterSubscriber,
} from "@/lib/newsletter-admin";
import { formatSupportMessageDateTime } from "@/lib/support/date";
import { pbErrorMessage } from "@/lib/pocketbase";
import { adminSelectMdClassName } from "@/lib/admin/select-styles";

const DISCOUNT_PRESETS = [5, 10, 15, 20, 25, 30] as const;

function formatSubscribedAt(iso: string): { date: string; time: string } {
  if (!iso) return { date: "—", time: "" };
  const full = formatSupportMessageDateTime(iso);
  const comma = full.lastIndexOf(",");
  if (comma === -1) return { date: full, time: "" };
  return {
    date: full.slice(0, comma).trim(),
    time: full.slice(comma + 1).trim(),
  };
}

export function SubscriberManager() {
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [discountTarget, setDiscountTarget] = useState<NewsletterSubscriber | null>(null);
  const [discountPreset, setDiscountPreset] = useState<string>("10");
  const [customPercent, setCustomPercent] = useState("15");
  const [sendingDiscount, setSendingDiscount] = useState(false);
  const [lastSentCode, setLastSentCode] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const items = await fetchNewsletterSubscribers();
      setSubscribers(items);
    } catch (err) {
      const msg = pbErrorMessage(err) ?? "Không tải được danh sách đăng ký";
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter((s) => s.email.toLowerCase().includes(q));
  }, [subscribers, query]);

  const handleDelete = async (subscriber: NewsletterSubscriber) => {
    if (
      !window.confirm(`Xóa email "${subscriber.email}" khỏi danh sách đăng ký ưu đãi?`)
    ) {
      return;
    }
    setDeletingId(subscriber.id);
    try {
      await deleteNewsletterSubscriber(subscriber.id);
      setSubscribers((prev) => prev.filter((s) => s.id !== subscriber.id));
      toast.success("Đã xóa email khỏi danh sách");
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Xóa thất bại");
    } finally {
      setDeletingId(null);
    }
  };

  const openDiscountDialog = (subscriber: NewsletterSubscriber) => {
    setDiscountTarget(subscriber);
    setDiscountPreset("10");
    setCustomPercent("15");
    setLastSentCode(null);
  };

  const handleSendDiscount = async () => {
    if (!discountTarget) return;
    const percent =
      discountPreset === "custom"
        ? Number.parseInt(customPercent, 10)
        : Number.parseInt(discountPreset, 10);
    if (!Number.isFinite(percent) || percent < 1 || percent > 90) {
      toast.error("Chọn mức giảm từ 1% đến 90%");
      return;
    }

    setSendingDiscount(true);
    try {
      const result = await sendSubscriberDiscount({
        subscriberId: discountTarget.id,
        percent,
      });
      setLastSentCode(result.code);
      await load();
      if (result.emailSent) {
        toast.success(`Đã gửi mã ${result.code} (${result.percent}%) tới ${result.email}`);
      } else {
        toast.success(`Đã tạo mã ${result.code} — ${result.emailNote ?? "copy và gửi cho khách"}`);
      }
    } catch (err) {
      toast.error(pbErrorMessage(err) ?? "Gửi mã thất bại");
    } finally {
      setSendingDiscount(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Đã copy mã");
    } catch {
      toast.error("Không copy được mã");
    }
  };

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[radial-gradient(circle_at_top_left,rgba(34,197,94,0.16),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))] p-6 shadow-[0_22px_80px_rgba(0,0,0,0.26)] md:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <Badge
              variant="outline"
              className="rounded-full border-emerald-500/25 bg-emerald-500/10 px-3 text-[11px] font-medium tracking-[0.16em] text-emerald-200"
            >
              Newsletter
            </Badge>
            <div className="space-y-2">
              <h1 className="font-heading text-3xl font-semibold tracking-tight text-zinc-50 md:text-4xl">
                Đăng ký nhận ưu đãi
              </h1>
              <p className="max-w-[62ch] text-sm leading-6 text-zinc-400 md:text-base">
                Gửi mã giảm % cho email đăng ký qua form bản tin. Cấu hình{" "}
                <code className="text-zinc-300">RESEND_API_KEY</code> trong .env.local để
                gửi email tự động.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/8 px-5 py-4 min-w-[160px]">
            <p className="text-[11px] uppercase tracking-[0.16em] text-emerald-300/80">
              Tổng email
            </p>
            <p className="mt-2 font-heading text-3xl font-semibold tabular-nums text-emerald-100">
              {subscribers.length}
            </p>
          </div>
        </div>
      </section>

      {loadError && (
        <div className="space-y-3">
          <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {loadError}
          </p>
          <PbRulesHint collection="subscribers" />
        </div>
      )}

      <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.03] shadow-[0_18px_60px_rgba(0,0,0,0.22)]">
        <div className="flex flex-col gap-3 border-b border-white/8 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-emerald-400" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold text-zinc-200">Danh sách email</h2>
            <span className="text-xs text-zinc-500 tabular-nums">({filtered.length})</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="search"
              placeholder="Tìm theo email..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-10 min-w-[220px] rounded-full border border-white/10 bg-black/20 px-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => void load()}
              disabled={loading}
              className="rounded-full border-white/10 bg-white/[0.04]"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              <span className="ml-2">Làm mới</span>
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="px-6 py-12 text-center text-sm text-zinc-500">Đang tải...</p>
        ) : filtered.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-zinc-500">
            {subscribers.length === 0
              ? "Chưa có email đăng ký ưu đãi."
              : "Không tìm thấy email khớp bộ lọc."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-5 py-3 md:px-6">Email</th>
                  <th className="px-5 py-3 md:px-6">Ngày đăng ký</th>
                  <th className="px-5 py-3 md:px-6">Mã ưu đãi gần nhất</th>
                  <th className="px-5 py-3 md:px-6 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((subscriber) => {
                  const subscribed = formatSubscribedAt(subscriber.createdAt);
                  return (
                    <tr
                      key={subscriber.id}
                      className="border-t border-white/8 text-zinc-200 hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-3.5 md:px-6">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-300">
                            <Mail className="h-4 w-4" strokeWidth={1.75} />
                          </span>
                          <span className="font-medium">{subscriber.email}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 md:px-6 tabular-nums text-zinc-300">
                        <p>{subscribed.date}</p>
                        {subscribed.time && (
                          <p className="text-xs text-zinc-500">{subscribed.time}</p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 md:px-6">
                        {subscriber.lastDiscountCode ? (
                          <div className="space-y-1">
                            <p className="font-mono text-xs text-emerald-300">
                              {subscriber.lastDiscountCode}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              Giảm {subscriber.lastDiscountPercent}%
                              {subscriber.lastDiscountSentAt
                                ? ` · ${formatSupportMessageDateTime(subscriber.lastDiscountSentAt)}`
                                : ""}
                            </p>
                          </div>
                        ) : (
                          <span className="text-zinc-500">Chưa gửi</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 md:px-6">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDiscountDialog(subscriber)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-zinc-400 transition hover:border-emerald-500/30 hover:bg-emerald-500/10 hover:text-emerald-300"
                            aria-label={`Gửi mã ưu đãi cho ${subscriber.email}`}
                            title="Gửi mã ưu đãi"
                          >
                            <Gift className="h-4 w-4" strokeWidth={1.75} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(subscriber)}
                            disabled={deletingId === subscriber.id}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-zinc-400 transition hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50"
                            aria-label={`Xóa ${subscriber.email}`}
                            title="Xóa"
                          >
                            {deletingId === subscriber.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog
        open={discountTarget != null}
        onOpenChange={(open) => {
          if (!open) {
            setDiscountTarget(null);
            setLastSentCode(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gửi mã ưu đãi</DialogTitle>
          </DialogHeader>
          {discountTarget && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Gửi mã giảm giá tới{" "}
                <span className="font-medium text-foreground">{discountTarget.email}</span>
              </p>

              {lastSentCode ? (
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 space-y-3">
                  <p className="text-sm text-emerald-100">Mã vừa tạo:</p>
                  <p className="font-mono text-lg font-semibold text-emerald-300">{lastSentCode}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    onClick={() => void copyCode(lastSentCode)}
                  >
                    Copy mã
                  </Button>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="discount-percent">Mức giảm (%)</Label>
                    <select
                      id="discount-percent"
                      value={discountPreset}
                      onChange={(e) => setDiscountPreset(e.target.value)}
                      className={adminSelectMdClassName}
                      disabled={sendingDiscount}
                    >
                      {DISCOUNT_PRESETS.map((n) => (
                        <option key={n} value={String(n)}>
                          Giảm {n}%
                        </option>
                      ))}
                      <option value="custom">Nhập tay...</option>
                    </select>
                  </div>
                  {discountPreset === "custom" && (
                    <div className="space-y-2">
                      <Label htmlFor="discount-custom">Phần trăm tùy chọn</Label>
                      <input
                        id="discount-custom"
                        type="number"
                        min={1}
                        max={90}
                        value={customPercent}
                        onChange={(e) => setCustomPercent(e.target.value)}
                        className="flex h-10 w-full rounded-xl border border-border bg-background px-3 text-sm"
                        disabled={sendingDiscount}
                      />
                    </div>
                  )}
                  <Button
                    type="button"
                    className="w-full rounded-full"
                    disabled={sendingDiscount}
                    onClick={() => void handleSendDiscount()}
                  >
                    {sendingDiscount ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Đang gửi...
                      </>
                    ) : (
                      <>
                        <Gift className="mr-2 h-4 w-4" />
                        Tạo & gửi mã
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
