import { Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type StockTone = "unknown" | "out" | "low" | "medium" | "ok";

export function getStockDisplay(stock: number | undefined) {
  if (stock === undefined) {
    return {
      tone: "unknown" as const,
      label: null,
      shortLabel: null,
      quantity: null,
    };
  }
  if (stock <= 0) {
    return {
      tone: "out" as const,
      label: "Hết hàng",
      shortLabel: "Hết",
      quantity: 0,
    };
  }
  if (stock <= 3) {
    return {
      tone: "low" as const,
      label: `Chỉ còn ${stock} sản phẩm`,
      shortLabel: `Còn ${stock}`,
      quantity: stock,
    };
  }
  if (stock <= 10) {
    return {
      tone: "medium" as const,
      label: `Còn ${stock} sản phẩm trong kho`,
      shortLabel: `Còn ${stock}`,
      quantity: stock,
    };
  }
  return {
    tone: "ok" as const,
    label: `Còn ${stock} sản phẩm trong kho`,
    shortLabel: `Còn ${stock}`,
    quantity: stock,
  };
}

const toneStyles: Record<
  StockTone,
  { badge: string; panel: string; dot: string; text: string }
> = {
  unknown: {
    badge: "border-border bg-muted/50 text-muted-foreground",
    panel: "border-border bg-muted/30 text-muted-foreground",
    dot: "bg-muted-foreground",
    text: "text-muted-foreground",
  },
  out: {
    badge: "border-destructive/30 bg-destructive/10 text-destructive",
    panel: "border-destructive/25 bg-destructive/5 text-destructive",
    dot: "bg-destructive",
    text: "text-destructive",
  },
  low: {
    badge: "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    panel: "border-amber-500/30 bg-amber-500/8 text-amber-800 dark:text-amber-200",
    dot: "bg-amber-500",
    text: "text-amber-700 dark:text-amber-300",
  },
  medium: {
    badge: "border-orange-500/30 bg-orange-500/8 text-orange-700 dark:text-orange-300",
    panel: "border-orange-500/25 bg-orange-500/5 text-orange-800 dark:text-orange-200",
    dot: "bg-orange-500",
    text: "text-orange-700 dark:text-orange-300",
  },
  ok: {
    badge: "border-emerald-500/30 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300",
    panel: "border-emerald-500/25 bg-emerald-500/5 text-emerald-800 dark:text-emerald-200",
    dot: "bg-emerald-500",
    text: "text-emerald-700 dark:text-emerald-300",
  },
};

interface ProductStockBadgeProps {
  stock?: number;
  size?: "sm" | "md";
  className?: string;
}

/** Nhãn nhỏ trên ảnh / danh sách */
export function ProductStockBadge({
  stock,
  size = "sm",
  className,
}: ProductStockBadgeProps) {
  if (stock === undefined) return null;

  const display = getStockDisplay(stock);
  const styles = toneStyles[display.tone];
  const text =
    size === "sm"
      ? display.shortLabel ?? display.label ?? ""
      : display.label ?? "";
  if (!text) return null;

  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-sm font-medium tabular-nums border",
        size === "sm" ? "text-[10px] px-1.5 py-0" : "text-xs px-2 py-0.5",
        styles.badge,
        className,
      )}
    >
      {text}
    </Badge>
  );
}

interface ProductStockPanelProps {
  stock?: number;
  sizeLabel?: string;
  className?: string;
}

/** Khối nổi bật trên trang chi tiết sản phẩm */
export function ProductStockPanel({
  stock,
  sizeLabel,
  className,
}: ProductStockPanelProps) {
  if (stock === undefined) return null;

  const display = getStockDisplay(stock);
  if (!display.label) return null;

  const styles = toneStyles[display.tone];

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-sm border px-4 py-3",
        styles.panel,
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-background/60">
        <Package className="h-4 w-4" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] uppercase tracking-wider opacity-80">
          {sizeLabel ?? "Tồn kho tổng"}
        </p>
        <p className={cn("text-sm font-semibold tabular-nums", styles.text)}>
          {display.quantity !== null && display.tone !== "out" ? (
            <>
              <span className="text-lg">{display.quantity}</span>
              <span className="font-normal text-xs ml-1.5 opacity-90">sản phẩm</span>
            </>
          ) : (
            display.label
          )}
        </p>
        {display.tone === "low" && (
          <p className="text-xs mt-0.5 opacity-90">Sắp hết — đặt nhanh kẻo lỡ</p>
        )}
        {display.tone === "out" && (
          <p className="text-xs mt-0.5 opacity-90">Vui lòng chọn sản phẩm khác</p>
        )}
      </div>
      <span
        className={cn("h-2.5 w-2.5 shrink-0 rounded-full", styles.dot)}
        aria-hidden
      />
    </div>
  );
}

/** Dòng tồn kho dưới giá trên thẻ sản phẩm */
export function ProductStockLine({ stock, className }: { stock?: number; className?: string }) {
  const display = getStockDisplay(stock);
  if (display.quantity === null) return null;

  const styles = toneStyles[display.tone];

  return (
    <p className={cn("text-xs tabular-nums mt-1.5 flex items-center gap-1.5", styles.text, className)}>
      <span className={cn("inline-block h-1.5 w-1.5 rounded-full shrink-0", styles.dot)} />
      {display.tone === "out" ? "Hết hàng" : `Tồn kho: ${display.quantity}`}
    </p>
  );
}

interface StockBreakdownRow {
  size: string;
  qty: number;
}

interface ProductStockBreakdownProps {
  rows: StockBreakdownRow[];
  selectedSize?: string;
  total: number;
  onSelectSize?: (size: string) => void;
  className?: string;
}

function stockStatusShort(qty: number) {
  if (qty <= 0) return "Hết";
  if (qty <= 3) return "Sắp hết";
  return "Còn hàng";
}

/** Combobox tồn kho từng size trên trang chi tiết */
export function ProductStockBreakdown({
  rows,
  selectedSize,
  total,
  onSelectSize,
  className,
}: ProductStockBreakdownProps) {
  if (rows.length === 0) return null;

  const viewSize =
    selectedSize || rows.find((row) => row.qty > 0)?.size || rows[0]?.size || "";
  const activeRow = rows.find((row) => row.size === viewSize) ?? rows[0];
  if (!activeRow) return null;

  const display = getStockDisplay(activeRow.qty);
  const styles = toneStyles[display.tone];

  return (
    <div className={cn("surface-card p-4 space-y-3", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">Tồn kho theo size</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          Tổng: <span className="font-semibold text-foreground">{total}</span>
        </p>
      </div>

      <div className="relative">
        <select
          value={viewSize}
          onChange={(e) => onSelectSize?.(e.target.value)}
          className={cn(
            "w-full appearance-none rounded-lg border border-border bg-background",
            "h-11 px-4 pr-10 text-sm font-medium cursor-pointer",
            "focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50",
          )}
          aria-label="Chọn size để xem tồn kho"
        >
          {rows.map((row) => (
            <option key={row.size} value={row.size} disabled={row.qty <= 0}>
              Size {row.size} — {row.qty} sp · {stockStatusShort(row.qty)}
            </option>
          ))}
        </select>
        <span
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs"
          aria-hidden
        >
          ▾
        </span>
      </div>

      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm",
          styles.panel,
        )}
      >
        <span className={cn("font-medium", styles.text)}>
          Size <span className="tabular-nums">{activeRow.size}</span>
        </span>
        <span className={cn("flex items-center gap-2 font-semibold tabular-nums", styles.text)}>
          <span className={cn("h-2 w-2 shrink-0 rounded-full", styles.dot)} />
          {activeRow.qty} sp · {stockStatusShort(activeRow.qty)}
        </span>
      </div>
    </div>
  );
}
