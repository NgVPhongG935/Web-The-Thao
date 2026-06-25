import type { Metadata } from "next";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { CheckoutContent } from "@/components/checkout/CheckoutContent";

export const metadata: Metadata = {
  title: "Thanh toán",
  description: "Thanh toán đơn hàng SPORTKICK qua VietQR",
};

export default function CheckoutPage() {
  return (
    <div className="container mx-auto px-4 py-10 md:py-14">
      <SectionHeading title="Thanh toán" />
      <CheckoutContent />
    </div>
  );
}
