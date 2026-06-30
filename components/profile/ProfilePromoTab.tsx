"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Copy, Gift, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { fetchMyPromos } from "@/lib/promo/client";
import type { CustomerPromo } from "@/lib/promo/types";
import { formatSupportMessageDateTime } from "@/lib/support/date";
import { cn } from "@/lib/utils";

export function ProfilePromoTab() {
  const [promos, setPromos] = useState<CustomerPromo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchMyPromos()
      .then(setPromos)
      .finally(() => setLoading(false));
  }, []);

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Đã copy mã ${code}`);
    } catch {
      toast.error("Không copy được — hãy chọn và copy thủ công");
    }
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground py-8 text-center">Đang tải hộp thư...</p>;
  }

  if (promos.length === 0) {
    return (
      <div className="text-center py-10 space-y-3">
        <Mail className="h-10 w-10 mx-auto text-muted-foreground/50" />
        <p className="text-sm text-muted-foreground">
          Chưa có thư ưu đãi. Đăng ký nhận tin ở footer hoặc chờ admin gửi mã.
        </p>
      </div>
    );
  }

  const unused = promos.filter((p) => !p.used);

  return (
    <div className="space-y-4">
      {unused.length > 0 && (
        <p className="text-sm text-primary bg-primary/10 border border-primary/20 rounded-sm px-3 py-2">
          Bạn có {unused.length} mã chưa dùng — áp dụng khi thanh toán.
        </p>
      )}

      <ul className="space-y-3">
        {promos.map((promo) => (
          <li
            key={promo.id}
            className={cn(
              "rounded-sm border p-4 space-y-3",
              promo.used
                ? "border-border bg-muted/20 opacity-75"
                : "border-primary/25 bg-primary/5",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-sm",
                    promo.used ? "bg-muted text-muted-foreground" : "bg-primary/15 text-primary",
                  )}
                >
                  <Gift className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-heading font-semibold text-sm">
                    {promo.title || `Giảm ${promo.percent}% đơn hàng`}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatSupportMessageDateTime(promo.sentAt)}
                    {promo.used && promo.usedAt ? ` · Đã dùng ${formatSupportMessageDateTime(promo.usedAt)}` : ""}
                  </p>
                </div>
              </div>
              <span
                className={cn(
                  "shrink-0 text-[10px] uppercase tracking-wider font-bold px-2 py-1 rounded-sm",
                  promo.used
                    ? "bg-muted text-muted-foreground"
                    : "bg-primary text-primary-foreground",
                )}
              >
                {promo.used ? "Đã dùng" : "Mới"}
              </span>
            </div>

            {promo.body && (
              <p className="text-sm text-muted-foreground leading-relaxed">{promo.body}</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <code className="text-base font-mono font-bold tracking-widest text-foreground bg-background border border-border px-3 py-1.5 rounded-sm">
                {promo.code}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-sm h-8"
                onClick={() => void copyCode(promo.code)}
              >
                <Copy className="h-3.5 w-3.5 mr-1.5" />
                Copy
              </Button>
              {!promo.used && (
                <Link
                  href="/checkout"
                  className={cn(buttonVariants({ size: "sm" }), "rounded-sm h-8")}
                >
                  Dùng ngay
                </Link>
              )}
            </div>

            <p className="text-[11px] text-muted-foreground">
              Giảm {promo.percent}% trên phần còn lại sau ưu đãi VIP (nếu có). Mỗi mã chỉ dùng một
              lần.
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
