import type { Metadata } from "next";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { CartSummary } from "@/components/cart/CartDrawer";

export const metadata: Metadata = {
  title: "Giỏ hàng",
  description: "Xem và quản lý giỏ hàng của bạn tại SPORTKICK",
};

export default function CartPage() {
  return (
    <div className="container mx-auto px-4 py-10 md:py-14">
      <SectionHeading title="Giỏ hàng" />
      <CartSummary />
    </div>
  );
}
