"use client";

import { Check, CreditCard, QrCode, Smartphone, Truck } from "lucide-react";
import {
  PAYMENT_METHODS,
  type PaymentMethodId,
} from "@/lib/payment-methods";
import { cn } from "@/lib/utils";

const ICONS: Record<PaymentMethodId, typeof QrCode> = {
  vietqr: QrCode,
  cod: Truck,
  momo: Smartphone,
  card: CreditCard,
};

interface PaymentMethodGridProps {
  value: PaymentMethodId;
  onChange: (id: PaymentMethodId) => void;
}

export function PaymentMethodGrid({ value, onChange }: PaymentMethodGridProps) {
  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-heading text-lg font-semibold tracking-tight">
          Phương thức thanh toán
        </h2>
        <p className="text-xs text-muted-foreground mt-1">
          Chọn cách thanh toán phù hợp — giao nhanh, chốt đơn thể thao.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {PAYMENT_METHODS.map((method) => {
          const Icon = ICONS[method.id];
          const selected = value === method.id;
          return (
            <button
              key={method.id}
              type="button"
              onClick={() => onChange(method.id)}
              className={cn(
                "group relative text-left p-4 rounded-sm border-2 transition-all",
                "skew-x-0 hover:-translate-y-0.5",
                selected
                  ? "border-primary bg-primary/10 shadow-[0_0_0_1px_hsl(var(--primary))]"
                  : "border-border bg-card hover:border-primary/40",
              )}
            >
              {selected && (
                <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
              <div className="flex items-start gap-3 pr-6">
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border",
                    selected
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border bg-muted/40 text-muted-foreground group-hover:text-foreground",
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-heading text-sm font-bold uppercase tracking-wide">
                    {method.title}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {method.description}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
