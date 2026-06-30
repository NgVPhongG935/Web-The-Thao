export type PaymentMethodId = "vietqr" | "cod" | "momo" | "card";

export interface PaymentMethodOption {
  id: PaymentMethodId;
  title: string;
  description: string;
}

export const PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    id: "vietqr",
    title: "Chuyển khoản VietQR",
    description: "Quét mã QR — xác nhận nhanh sau khi chuyển",
  },
  {
    id: "cod",
    title: "Thanh toán khi nhận hàng",
    description: "COD — kiểm hàng rồi trả tiền mặt",
  },
  {
    id: "momo",
    title: "Ví MoMo",
    description: "Thanh toán qua ứng dụng MoMo",
  },
  {
    id: "card",
    title: "Thẻ quốc tế / ATM",
    description: "Visa, Mastercard, thẻ nội địa",
  },
];

export function paymentMethodLabel(id: string): string {
  return PAYMENT_METHODS.find((m) => m.id === id)?.title ?? id;
}

export function paymentMethodBadgeClass(id: string | undefined): string {
  switch (id) {
    case "vietqr":
      return "border-primary/30 bg-primary/10 text-primary";
    case "cod":
      return "border-amber-500/30 bg-amber-500/10 text-amber-200";
    case "momo":
      return "border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-200";
    case "card":
      return "border-sky-500/30 bg-sky-500/10 text-sky-200";
    default:
      return "border-white/10 bg-white/[0.06] text-zinc-400";
  }
}
