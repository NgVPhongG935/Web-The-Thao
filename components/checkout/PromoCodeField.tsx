"use client";

import { useState } from "react";
import { Tag, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validatePromoCode } from "@/lib/promo/client";
import type { AppliedPromo } from "@/lib/promo/pricing";
import { cn } from "@/lib/utils";

interface PromoCodeFieldProps {
  applied: AppliedPromo | null;
  onApplied: (promo: AppliedPromo | null) => void;
  className?: string;
}

export function PromoCodeField({ applied, onApplied, className }: PromoCodeFieldProps) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleApply = async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      toast.error("Nhập mã ưu đãi");
      return;
    }
    setLoading(true);
    try {
      const result = await validatePromoCode(trimmed);
      onApplied({
        promoId: result.promoId,
        code: result.code,
        percent: result.percent,
      });
      toast.success(`Đã áp mã ${result.code} — giảm ${result.percent}%`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Mã không hợp lệ");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    onApplied(null);
    setCode("");
  };

  if (applied) {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-2 rounded-sm border border-primary/30 bg-primary/5 px-3 py-2.5",
          className,
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Tag className="h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{applied.code}</p>
            <p className="text-xs text-muted-foreground">Giảm {applied.percent}% sau VIP</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClear}
          className="shrink-0 p-1 text-muted-foreground hover:text-foreground"
          aria-label="Gỡ mã ưu đãi"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      <p className="text-sm font-medium flex items-center gap-1.5">
        <Tag className="h-4 w-4 text-primary" />
        Mã ưu đãi
      </p>
      <div className="flex gap-2">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Nhập mã từ hộp thư"
          className="uppercase tracking-wider font-mono text-sm"
          disabled={loading}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void handleApply();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="shrink-0 rounded-sm"
          disabled={loading}
          onClick={() => void handleApply()}
        >
          {loading ? "..." : "Áp dụng"}
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Mã do admin gửi qua email — xem trong tab{" "}
        <strong className="text-foreground">Ưu đãi</strong> tại tài khoản. Mỗi mã chỉ dùng một
        lần.
      </p>
    </div>
  );
}
